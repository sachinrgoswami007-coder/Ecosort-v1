import { createBrowserClient } from '@supabase/ssr'

const offlineDemoFetch: typeof fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input)
  const headers = new Headers(init?.headers)
  if (input instanceof Request) {
    input.headers.forEach((v, k) => {
      if (!headers.has(k)) headers.set(k, v)
    })
  }

  // Auth endpoints
  if (url.includes('/auth/v1/')) {
    return new Response(JSON.stringify({ user: null, session: null }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // PostgREST single-row requests
  const accept = headers.get('Accept') || ''
  if (accept.includes('application/vnd.pgrst.object+json')) {
    return new Response(JSON.stringify(null), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // PostgREST list / count queries
  return new Response(JSON.stringify([]), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Content-Range': '0-0/0',
    },
  })
}

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !key || url === 'your_supabase_project_url') {
    // When Supabase env vars are absent, avoid slow network timeouts to a placeholder host
    return createBrowserClient(
      'https://placeholder.supabase.co',
      'placeholder-anon-key',
      {
        global: { fetch: offlineDemoFetch },
      }
    )
  }

  return createBrowserClient(url, key)
}
