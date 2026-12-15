import { NextRequest, NextResponse } from 'next/server'
import { callGroqChat, getGroqApiKey } from '@/backend/ai/groq'
import type { DisposalGuidanceResult } from '@/shared/types'

export async function POST(request: NextRequest) {
  try {
    if (!getGroqApiKey()) {
      return NextResponse.json(
        { error: 'AI service not configured. Please set GROQ_API_KEY in .env.local.' },
        { status: 503 }
      )
    }

    const body = await request.json().catch(() => null)
    const item = typeof body?.item === 'string' ? body.item.trim() : ''
    const context = typeof body?.context === 'string' ? body.context.trim() : ''
    const municipality =
      typeof body?.municipality === 'string' && body.municipality.trim()
        ? body.municipality.trim()
        : 'KDMC (Kalyan-Dombivli Municipal Corporation)'

    if (!item || item.length < 2) {
      return NextResponse.json(
        { error: 'Please enter a waste item or material to get disposal guidance.' },
        { status: 400 }
      )
    }

    if (item.length > 400) {
      return NextResponse.json(
        { error: 'Description is too long. Please keep it under 400 characters.' },
        { status: 400 }
      )
    }

    const systemPrompt = `You are EcoSort's Smart Disposal Guidance AI expert specializing in urban waste segregation, recycling, composting, hazardous waste safety, and municipal guidelines (including ${municipality}).
Always return ONLY a valid JSON object matching this exact schema:
{
  "item_name": "string (clean normalized name of the item)",
  "waste_category": "one of: Wet Waste | Dry Waste | Recyclable | Non-Recyclable | Hazardous | E-Waste | Sanitary / Biomedical",
  "recommended_bin": "string (e.g., Green Bin (Wet Waste), Blue Bin (Dry Waste), Red Bin (Domestic Hazardous), Purple E-Waste Collection Point)",
  "bin_color": "hex color code string (#16a34a for Wet/Green, #2563eb for Dry/Blue, #eab308 for Recyclable/Yellow, #dc2626 for Hazardous/Red, #7c3aed for E-Waste/Purple, #6b7280 for Non-Recyclable)",
  "recyclable": boolean,
  "compostable": boolean,
  "hazardous": boolean,
  "confidence_note": "short 1-sentence note if condition matters (e.g., clean vs food-soiled)",
  "segregation_steps": ["3 to 4 short, actionable preparation steps before disposal"],
  "dos": ["2 to 3 specific best practices"],
  "donts": ["2 to 3 common mistakes to avoid"],
  "environmental_impact": "2 concise sentences explaining why proper disposal matters",
  "kdmc_disposal_note": "1-2 sentences tailored to ${municipality} door-to-door Ghanta Gadi or ward drop-off procedures",
  "reuse_alternatives": ["1 to 2 practical reuse or reduction tips"]
}`

    const userPrompt = context
      ? `Waste item: "${item}"\nAdditional context/condition: "${context}"`
      : `Waste item: "${item}"`

    const { content, model } = await callGroqChat({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.2,
      maxTokens: 1600,
      jsonMode: true,
    })

    const jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    const parsed = JSON.parse(jsonStr) as Partial<DisposalGuidanceResult>

    const guidance: DisposalGuidanceResult = {
      item_name: parsed.item_name || item,
      waste_category: parsed.waste_category || 'Dry Waste',
      recommended_bin: parsed.recommended_bin || 'Blue Bin (Dry Waste)',
      bin_color: parsed.bin_color || '#2563eb',
      recyclable: Boolean(parsed.recyclable),
      compostable: Boolean(parsed.compostable),
      hazardous: Boolean(parsed.hazardous),
      confidence_note: parsed.confidence_note || '',
      segregation_steps: Array.isArray(parsed.segregation_steps) ? parsed.segregation_steps : [],
      dos: Array.isArray(parsed.dos) ? parsed.dos : [],
      donts: Array.isArray(parsed.donts) ? parsed.donts : [],
      environmental_impact: parsed.environmental_impact || '',
      kdmc_disposal_note: parsed.kdmc_disposal_note || '',
      reuse_alternatives: Array.isArray(parsed.reuse_alternatives) ? parsed.reuse_alternatives : [],
    }

    return NextResponse.json({ success: true, guidance, model })
  } catch (error) {
    console.error('Smart disposal guidance error:', error)
    return NextResponse.json(
      { error: 'Unable to generate disposal guidance right now. Please try again.' },
      { status: 500 }
    )
  }
}
