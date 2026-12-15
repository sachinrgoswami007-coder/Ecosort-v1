import type { LearningContent } from '@/shared/types'

export const DEFAULT_LEARNING_GUIDES: LearningContent[] = [
  {
    id: 'guide-waste-segregation-basics',
    title: 'Introduction to Waste Segregation',
    description:
      'A simple 4-bin visual guide to separating household waste correctly before collection.',
    category: 'waste-segregation',
    content_type: 'guide',
    image_url: null,
    video_url: null,
    difficulty: 'beginner',
    points_reward: 20,
    order_index: 1,
    is_published: true,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    content: `# Waste Segregation Made Easy

Separating your trash at home takes less than 30 seconds a day and keeps recyclable materials clean while preventing landfills from overflowing.

## The 4 Simple Bins
- **Green Bin (Wet Waste):** Vegetable peels, fruit scraps, cooked leftovers, tea leaves, coffee grounds, and garden leaves.
- **Blue Bin (Dry & Recyclable Waste):** Clean plastic bottles, paper, cardboard, newspapers, metal cans, and glass jars.
- **Red Bin (Domestic Hazardous & Sanitary):** Expired medicines, wrapped sanitary pads/diapers, paint cans, syringes, and chemical bottles.
- **Purple Point (E-Waste):** Old phones, chargers, batteries, broken headphones, and CFL/LED bulbs.

## Why It Matters
1. Clean dry waste can actually be recycled instead of being ruined by wet food residue.
2. Wet waste can be turned into nutrient-rich compost for parks and farms.
3. Sanitation workers stay safe from sharp objects, chemicals, and medical waste.`,
  },
  {
    id: 'guide-wet-vs-dry',
    title: 'Wet Waste vs Dry Waste: Everyday Examples',
    description:
      'Stop guessing! Learn the clearest rules and tricky items for Green vs Blue bins.',
    category: 'waste-segregation',
    content_type: 'article',
    image_url: null,
    video_url: null,
    difficulty: 'beginner',
    points_reward: 20,
    order_index: 2,
    is_published: true,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    content: `# Wet vs Dry Waste

## What Goes in Wet Waste (Green Bin)?
- Kitchen scraps, fruit & vegetable peels
- Leftover cooked food, bones, and eggshells
- Tea bags, tea leaves, and coffee grounds
- Wilted flowers and small garden trimmings

## What Goes in Dry Waste (Blue Bin)?
- Newspapers, office paper, and flattened cardboard boxes
- Rinsed plastic bottles, shampoo bottles, and milk pouches
- Aluminum cans, tin cans, and clean foil
- Glass bottles and jars (keep unbroken if possible)

## Common Tricky Items
- **Greasy pizza box:** Tear off the clean lid for the **Blue Bin**; put the oil-soaked bottom in the **Green/Compost** or general waste, never with clean paper.
- **Used tissue / paper napkins:** Put in **Wet Waste** (they cannot be recycled once food-soiled).
- **Milk cartons / Tetra Paks:** Empty, rinse lightly, flatten, and put in the **Blue Bin**.`,
  },
  {
    id: 'guide-recycling-101',
    title: 'Recycling 101: Rinse, Dry & Sort',
    description:
      'Three golden rules so your recyclables actually get recycled instead of rejected.',
    category: 'recycling',
    content_type: 'guide',
    image_url: null,
    video_url: null,
    difficulty: 'beginner',
    points_reward: 20,
    order_index: 3,
    is_published: true,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    content: `# Recycling 101

## The 3 Golden Rules
1. **Empty & Rinse:** A quick shake of water removes leftover milk, sauce, or juice that spoils an entire batch of paper or plastic.
2. **Keep It Dry:** Never mix wet kitchen waste with paper, cardboard, or plastics.
3. **Flatten & Save Space:** Crush bottles and flatten cardboard boxes so collection bags hold more.

## Easy to Recycle
- Glass bottles and jars
- Aluminum and steel food cans
- Clean newspapers, notebooks, and cardboard
- Rigid plastics (#1 PET water bottles, #2 HDPE detergent jugs)

## Do NOT Put in Recycling
- Food-soaked paper plates and tissues
- Broken ceramics, mirrors, or window glass
- Medical waste, diapers, or batteries (use Red / Purple disposal)`,
  },
  {
    id: 'guide-home-composting',
    title: 'Composting at Home: Turn Kitchen Scraps into Soil',
    description:
      'Step-by-step guide to odor-free balcony or backyard composting in simple layers.',
    category: 'composting',
    content_type: 'guide',
    image_url: null,
    video_url: null,
    difficulty: 'intermediate',
    points_reward: 20,
    order_index: 4,
    is_published: true,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    content: `# Home Composting Guide

Composting turns daily kitchen scraps into dark, earthy fertilizer for potted plants and gardens — with zero foul smell when balanced right.

## The Green + Brown Formula
- **Greens (Wet & Nitrogen-rich):** Vegetable peels, fruit scraps, coffee grounds, tea leaves.
- **Browns (Dry & Carbon-rich):** Dry autumn leaves, shredded cardboard, cocopeat, sawdust.

## 5 Easy Steps
1. Start with a ventilated bin or terracotta pot with small air holes.
2. Add a base layer of **Browns** (dry leaves or cocopeat) to absorb moisture.
3. Mix in daily **Greens** (chopped smaller for faster breakdown).
4. Always cover fresh food scraps with an equal handful of Browns to prevent fruit flies and odor.
5. Stir once a week; harvest rich compost in 6–10 weeks.

## Avoid in Small Home Bins
- Meat, fish, dairy, and heavy oily curries (they attract pests in small apartment bins).`,
  },
  {
    id: 'guide-plastic-codes',
    title: 'Plastic Waste & Multi-Layer Packaging (MLP)',
    description:
      'Understand resin codes #1 to #7, chip packets, and practical ways to reduce single-use plastic.',
    category: 'plastic',
    content_type: 'article',
    image_url: null,
    video_url: null,
    difficulty: 'intermediate',
    points_reward: 20,
    order_index: 5,
    is_published: true,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    content: `# Understanding Plastic Types

Look at the small triangle number stamped on plastic containers:

## Common Resin Codes
1. **#1 PET (Water & soda bottles):** Widely recyclable. Rinse, crush, and put in the Blue Bin.
2. **#2 HDPE (Milk jugs, shampoo & detergent bottles):** Highly recyclable and durable.
3. **#3 PVC (Pipes, blister packs):** Difficult to recycle; avoid burning.
4. **#4 LDPE (Squeeze bottles, thick carry bags):** Accepted at dry waste MRF centers when clean.
5. **#5 PP (Yogurt tubs, food containers, bottle caps):** Increasingly recyclable; rinse well.
6. **#6 PS (Thermocol / Styrofoam):** Rarely recycled — try to refuse foam packaging.
7. **#7 Other / Multi-Layer Plastic (Chip packets, snack wrappers):** Keep clean and dry in the **Blue Dry Waste Bin** so municipal MRF plants can send it for co-processing or road/fuel recovery.`,
  },
  {
    id: 'guide-ewaste-disposal',
    title: 'E-Waste & Batteries: Safe Disposal Guide',
    description:
      'Never throw batteries, chargers, or CFL bulbs into regular bins. Learn safe drop-off options.',
    category: 'e-waste',
    content_type: 'article',
    image_url: null,
    video_url: null,
    difficulty: 'beginner',
    points_reward: 20,
    order_index: 6,
    is_published: true,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    content: `# E-Waste: Safe Disposal

## What Counts as E-Waste?
- Mobile phones, laptops, tablets, and keyboards
- Power banks, AA/AAA cells, and lithium-ion batteries
- Charging cables, adapters, and earphones
- CFL bulbs, tube lights, and LED lamps

## Why Never Throw E-Waste in Regular Trash?
- Batteries can spark fires inside garbage trucks and landfills.
- Electronics contain lead, mercury, and cadmium that leak into soil and groundwater.

## How to Dispose Safely
1. Store old gadgets and dead batteries in a dedicated cardboard box at home.
2. Tape the metal terminals of lithium or 9V batteries before drop-off.
3. Wipe personal data / factory-reset phones and laptops before handing them over.
4. Drop them off at **KDMC E-Waste Kiosks** or monthly mobile e-waste collection vans (check the **KDMC Municipal** tab or **Live Drive Map**).`,
  },
]
