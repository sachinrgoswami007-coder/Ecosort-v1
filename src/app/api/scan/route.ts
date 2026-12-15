import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { createServerSupabaseClient, createServiceRoleClient } from '@/backend/db/supabaseServer'
import { POINT_RULES } from '@/shared/data/rewardsData'

const isSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
    process.env.NEXT_PUBLIC_SUPABASE_URL !== 'your_supabase_project_url'
)

// Server-side in-memory duplicate image hash guard (supplemented by DB/client persistence)
const recentImageHashes = new Set<string>()

export async function POST(request: NextRequest) {
  try {
    const geminiKey = process.env.GEMINI_API_KEY?.trim()
    if (!geminiKey) {
      return NextResponse.json(
        { error: 'AI service not configured. Please set GEMINI_API_KEY in your environment variables.' },
        { status: 503 }
      )
    }

    let userId = 'demo-user'
    let dailyCount = 0
    const today = new Date().toISOString().split('T')[0]

    if (isSupabaseConfigured) {
      const supabase = await createServerSupabaseClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
      userId = user.id

      const serviceClient = createServiceRoleClient()
      const { data: profile } = await serviceClient
        .from('profiles')
        .select('daily_scan_count, last_scan_date')
        .eq('id', user.id)
        .single()

      dailyCount = profile?.daily_scan_count || 0
      if (profile?.last_scan_date !== today) {
        dailyCount = 0
      }
      if (dailyCount >= POINT_RULES.SCAN_DAILY_LIMIT) {
        return NextResponse.json(
          { error: `Daily scan limit reached (${POINT_RULES.SCAN_DAILY_LIMIT} per day). Try again tomorrow!` },
          { status: 429 }
        )
      }
    }

    const formData = await request.formData()
    const imageFile = formData.get('image') as File | null
    if (!imageFile) {
      return NextResponse.json({ error: 'No image provided' }, { status: 400 })
    }

    const bytes = await imageFile.arrayBuffer()
    const buffer = Buffer.from(bytes)
    const imageHash = createHash('sha256').update(buffer).digest('hex')
    const base64 = buffer.toString('base64')
    const mimeType = imageFile.type || 'image/jpeg'

    const isServerDuplicate = recentImageHashes.has(imageHash)
    if (!isServerDuplicate) {
      recentImageHashes.add(imageHash)
      if (recentImageHashes.size > 500) {
        const first = recentImageHashes.values().next().value
        if (first) recentImageHashes.delete(first)
      }
    }

    const models = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3.8-flash']
    const requestBody = JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: `Analyze this waste image carefully. Check whether the image shows a single waste item OR mixed/multiple different materials (for example: paper + glass + plastic + food waste together).
Return ONLY a valid JSON object with these fields:
- waste_name: string (concise name, e.g. "Dry Autumn Leaves" or "Mixed Paper, Glass & Plastic Waste")
- waste_category: string (one of: "Wet Waste", "Dry Waste", "Recyclable", "Non-Recyclable", "Hazardous", "E-Waste", "Mixed Waste")
- recommended_bin: string (e.g. "Green Bin (Wet Waste)" or "Separate into Multiple Bins (Blue, Green & Recyclable)")
- bin_color: string (hex color code for primary bin, e.g. "#16a34a" green, "#2563eb" blue, "#eab308" yellow, "#dc2626" red, "#7c3aed" purple)
- recyclable: boolean
- is_mixed: boolean (true if 2 or more distinct waste categories/materials appear in the image)
- mixed_items: array of objects (if is_mixed is true, list each material separately; if single material, return []):
  [
    {
      "item": "string (e.g. Cardboard / Paper)",
      "material": "string (e.g. Paper)",
      "waste_category": "Wet Waste | Dry Waste | Recyclable | Non-Recyclable | Hazardous | E-Waste",
      "recommended_bin": "string (e.g. Green Paper Bin or Blue Dry Waste Bin)",
      "bin_color": "hex color code",
      "instruction": "1 short sentence explaining how to separate and dispose of this specific item"
    }
  ]
- disposal_instructions: string (2-3 sentences; if mixed, clearly tell the user which item goes into which colored bin)
- environmental_impact: string (2-3 sentences on environmental impact)
- confidence_score: number (0 to 1, your confidence in the classification)

Return ONLY valid JSON, no markdown formatting.`,
            },
            {
              inlineData: {
                mimeType,
                data: base64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 2048,
        responseMimeType: 'application/json',
      },
    })

    let geminiResponse: Response | null = null
    let lastError = ''

    for (const model of models) {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`

      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const resp = await fetch(geminiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: requestBody,
          })

          if (resp.ok) {
            geminiResponse = resp
            break
          }

          lastError = await resp.text()
          console.error(`Gemini ${model} attempt ${attempt + 1} error:`, lastError)

          if (resp.status === 404 || resp.status === 400 || resp.status === 403) break
          if (resp.status === 503 || resp.status === 429) {
            await new Promise((r) => setTimeout(r, 1500))
          }
        } catch (e) {
          console.error(`Gemini ${model} attempt ${attempt + 1} fetch error:`, e)
          lastError = String(e)
        }
      }

      if (geminiResponse) break
    }

    if (!geminiResponse) {
      console.error('All Gemini models failed. Last error:', lastError)
      return NextResponse.json(
        { error: 'AI analysis failed. Please verify GEMINI_API_KEY and try again.' },
        { status: 502 }
      )
    }

    const geminiData = await geminiResponse.json()
    const parts: Array<{ text?: string }> = geminiData.candidates?.[0]?.content?.parts || []
    const textContent = parts.map((p) => p.text || '').join('').trim()

    if (!textContent) {
      return NextResponse.json(
        { error: 'AI returned no results. Try with a clearer image.' },
        { status: 422 }
      )
    }

    let scanResult
    try {
      const cleaned = textContent.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
      const start = cleaned.indexOf('{')
      const end = cleaned.lastIndexOf('}')
      const jsonStr = start !== -1 && end !== -1 ? cleaned.slice(start, end + 1) : cleaned
      scanResult = JSON.parse(jsonStr)
    } catch {
      console.error('Failed to parse Gemini response:', textContent)
      return NextResponse.json(
        { error: 'AI returned an unexpected format. Please try again.' },
        { status: 422 }
      )
    }

    const needsVerification = (scanResult.confidence_score || 0) < 0.6
    const mixedItems = Array.isArray(scanResult.mixed_items) ? scanResult.mixed_items : []
    const isMixed = Boolean(scanResult.is_mixed || mixedItems.length > 1)
    const pointsToAward = isServerDuplicate ? 0 : POINT_RULES.SCAN_BASE

    if (!isSupabaseConfigured) {
      const demoScan = {
        id: crypto.randomUUID(),
        user_id: userId,
        image_url: null,
        waste_name: scanResult.waste_name || 'Unknown Waste Item',
        waste_category: scanResult.waste_category || (isMixed ? 'Mixed Waste' : 'Non-Recyclable'),
        recommended_bin: scanResult.recommended_bin || 'General Waste',
        bin_color: scanResult.bin_color || '#6b7280',
        recyclable: scanResult.recyclable ?? false,
        disposal_instructions: scanResult.disposal_instructions || '',
        environmental_impact: scanResult.environmental_impact || '',
        confidence_score: scanResult.confidence_score ?? 0.8,
        needs_verification: needsVerification,
        points_awarded: pointsToAward,
        is_mixed: isMixed,
        mixed_items: mixedItems,
        image_hash: imageHash,
        created_at: new Date().toISOString(),
      }
      return NextResponse.json({
        success: true,
        scan: demoScan,
        pointsAwarded: pointsToAward,
        imageHash,
        duplicateImage: isServerDuplicate,
        demoMode: true,
      })
    }

    const serviceClient = createServiceRoleClient()

    const { data: scan, error: scanError } = await serviceClient
      .from('waste_scans')
      .insert({
        user_id: userId,
        waste_name: scanResult.waste_name || 'Unknown',
        waste_category: scanResult.waste_category || 'Non-Recyclable',
        recommended_bin: scanResult.recommended_bin || 'General Waste',
        bin_color: scanResult.bin_color || '#6b7280',
        recyclable: scanResult.recyclable ?? false,
        disposal_instructions: scanResult.disposal_instructions || '',
        environmental_impact: scanResult.environmental_impact || '',
        confidence_score: scanResult.confidence_score || 0,
        needs_verification: needsVerification,
        points_awarded: pointsToAward,
      })
      .select()
      .single()

    if (scanError) {
      console.error('DB error:', scanError)
      return NextResponse.json({ error: 'Failed to save scan results.' }, { status: 500 })
    }

    if (pointsToAward > 0) {
      await serviceClient.from('point_transactions').insert({
        user_id: userId,
        points: pointsToAward,
        transaction_type: 'scan',
        description: `Scanned: ${scanResult.waste_name}`,
        reference_id: scan.id,
        reference_type: 'waste_scan',
      })

      const { data: currentProfile } = await serviceClient
        .from('profiles')
        .select('total_points, waste_scans_count')
        .eq('id', userId)
        .single()

      if (currentProfile) {
        await serviceClient
          .from('profiles')
          .update({
            total_points: (currentProfile.total_points || 0) + pointsToAward,
            waste_scans_count: (currentProfile.waste_scans_count || 0) + 1,
            daily_scan_count: dailyCount + 1,
            last_scan_date: today,
          })
          .eq('id', userId)
      }
    }

    return NextResponse.json({
      success: true,
      scan: {
        ...scan,
        is_mixed: isMixed,
        mixed_items: mixedItems,
        image_hash: imageHash,
      },
      pointsAwarded: pointsToAward,
      imageHash,
      duplicateImage: isServerDuplicate,
    })
  } catch (error) {
    console.error('Scan error:', error)
    return NextResponse.json({ error: 'An unexpected error occurred.' }, { status: 500 })
  }
}
