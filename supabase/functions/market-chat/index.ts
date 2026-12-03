const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store'
};

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {...corsHeaders, 'Content-Type':'application/json'}
  });
}

function serviceHeaders(serviceKey: string) {
  return {
    apikey:serviceKey,
    Authorization:`Bearer ${serviceKey}`
  };
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', {headers:corsHeaders});
  if (request.method !== 'POST') return respond(405, {error:'Method not allowed'});
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > 20000) return respond(413, {error:'ข้อความมีขนาดใหญ่เกินไป'});

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const openAiKey = Deno.env.get('OPENAI_API_KEY');
  if (!supabaseUrl || !anonKey || !serviceKey) {
    console.error('Supabase server environment is incomplete');
    return respond(500, {error:'การตั้งค่า Supabase Edge Function ไม่ครบ'});
  }
  if (!openAiKey) return respond(503, {error:'ยังไม่ได้ตั้งค่า OPENAI_API_KEY ใน Edge Function'});

  const authorization = request.headers.get('authorization');
  if (!authorization) return respond(401, {error:'กรุณาเข้าสู่ระบบก่อนใช้ผู้ช่วย AI'});
  let userResponse: Response;
  try {
    userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers:{apikey:anonKey, Authorization:authorization}
    });
  } catch(error) {
    console.error('Supabase user verification request failed', error);
    return respond(502, {error:'ตรวจสอบบัญชีผู้ใช้ไม่สำเร็จ'});
  }
  if (!userResponse.ok) return respond(401, {error:'เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง'});
  const user = await userResponse.json();
  if (typeof user.id !== 'string') return respond(401, {error:'ไม่พบผู้ใช้ที่เข้าสู่ระบบ'});

  let body: {messages?: unknown};
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 20000) {
      return respond(413, {error:'ข้อความมีขนาดใหญ่เกินไป'});
    }
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return respond(400, {error:'รูปแบบคำขอไม่ถูกต้อง'});
    }
    body = parsed as {messages?: unknown};
  } catch {
    return respond(400, {error:'รูปแบบคำขอไม่ถูกต้อง'});
  }
  if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 12) {
    return respond(400, {error:'ส่งประวัติสนทนา 1–12 ข้อความ'});
  }
  const messages: Array<{role:'user'|'assistant';content:string}> = [];
  for (const item of body.messages) {
    if (!item || !['user','assistant'].includes(item.role) || typeof item.content !== 'string') {
      return respond(400, {error:'รูปแบบข้อความไม่ถูกต้อง'});
    }
    const content = item.content.trim();
    if (!content || content.length > 1500) return respond(400, {error:'ข้อความต้องมีความยาวไม่เกิน 1,500 ตัวอักษร'});
    messages.push({role:item.role, content});
  }
  if (messages[messages.length - 1].role !== 'user') {
    return respond(400, {error:'ข้อความล่าสุดต้องมาจากผู้ใช้'});
  }

  let quota: string;
  try {
    const quotaResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/market_record_ai_usage`, {
      method:'POST',
      headers:{apikey:anonKey, Authorization:authorization, 'Content-Type':'application/json'},
      body:'{}'
    });
    if (!quotaResponse.ok) throw new Error(`AI quota RPC returned ${quotaResponse.status}`);
    quota = await quotaResponse.json();
  } catch(error) {
    console.error('AI quota reservation failed', error);
    return respond(503, {error:'ตรวจสอบโควตาการใช้งาน AI ไม่สำเร็จ'});
  }
  if (quota === 'minute_limit') return respond(429, {error:'ใช้งานผู้ช่วย AI บ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่'});
  if (quota === 'daily_limit') return respond(429, {error:'ใช้โควตาผู้ช่วย AI ของวันนี้ครบแล้ว กรุณาลองใหม่วันพรุ่งนี้'});
  if (quota !== 'ok') return respond(503, {error:'ไม่สามารถจองโควตาการใช้งาน AI ได้'});

  const headers = serviceHeaders(serviceKey);
  try {
    const productsUrl = new URL(`${supabaseUrl}/rest/v1/market_products`);
    productsUrl.searchParams.set('select', 'name,category,price,unit,stock');
    productsUrl.searchParams.set('is_active', 'eq.true');
    productsUrl.searchParams.set('order', 'category.asc,name.asc');
    const productsResponse = await fetch(productsUrl, {headers});
    if (!productsResponse.ok) throw new Error(`Product catalog query returned ${productsResponse.status}`);
    const products = await productsResponse.json();

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    let aiResponse: Response;
    try {
      aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
        method:'POST',
        headers:{
          Authorization:`Bearer ${openAiKey}`,
          'Content-Type':'application/json'
        },
        signal:controller.signal,
        body:JSON.stringify({
          model:Deno.env.get('OPENAI_MODEL') || 'gpt-4o-mini',
          temperature:0.4,
          max_tokens:500,
          messages:[
            {
              role:'system',
              content:`คุณเป็นผู้ช่วยของตลาดสดออนไลน์ ตอบเป็นภาษาไทยอย่างสุภาพและกระชับ ใช้ข้อมูลสินค้าและราคาจากแคตตาล็อกด้านล่างเท่านั้น ห้ามแต่งราคา/สต็อก ห้ามอ้างว่าสั่งซื้อหรือเปลี่ยนแปลงตะกร้าแล้ว ให้แนะนำลูกค้าไปเพิ่มสินค้าและยืนยันรายการในเว็บไซต์ หากไม่มีข้อมูลให้บอกตามตรงและแนะนำให้ติดต่อร้าน แคตตาล็อก: ${JSON.stringify(products)}`
            },
            ...messages
          ]
        })
      });
    } finally {
      clearTimeout(timeout);
    }
    if (!aiResponse.ok) {
      console.error('OpenAI API returned an error status', aiResponse.status);
      return respond(502, {error:'ผู้ให้บริการ AI ตอบกลับไม่สำเร็จ กรุณาลองใหม่ภายหลัง'});
    }
    const result = await aiResponse.json();
    const reply = result.choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) {
      console.error('OpenAI API response did not contain a text reply');
      return respond(502, {error:'ผู้ให้บริการ AI ไม่ได้ส่งข้อความตอบกลับ'});
    }
    return respond(200, {reply:reply.trim()});
  } catch(error) {
    console.error('Market AI request failed', error);
    return respond(502, {error:'เรียกผู้ช่วย AI ไม่สำเร็จ กรุณาลองใหม่ภายหลัง'});
  }
});
