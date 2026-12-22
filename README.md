# 🌱 EcoSort
### AI-Powered Waste Management & Sustainability Platform

<p align="center">
  <a href="https://ecosort-v1-ofqb.vercel.app/">
    <img src="https://img.shields.io/badge/LIVE%20DEMO-Visit%20EcoSort-16A34A?style=for-the-badge" alt="Live Demo"/>
  </a>
  <a href="https://github.com/sachinrgoswami007-coder/Ecosort-v1.git">
    <img src="https://img.shields.io/badge/GitHub-View%20Repository-181717?style=for-the-badge&logo=github" alt="GitHub Repository"/>
  </a>
</p>

---

**Making waste segregation smarter. Making sustainability a community effort.**

EcoSort is an AI-powered environmental platform designed to make waste management more accessible, interactive, and community-driven.

It combines AI-based waste identification, responsible disposal recommendations, environmental communities, and gamified activities to encourage people to take practical steps towards a cleaner and more sustainable future.

Rather than treating waste management as an individual responsibility, EcoSort aims to bring people together through technology and collective environmental action.

---

## ✨ Features

### ♻️ AI Waste Scanner
Identify waste and understand how to dispose of it responsibly.

- Upload or capture an image of waste.
- Use Google Gemini Vision for AI-powered image analysis.
- Identify waste categories.
- Receive recommended disposal bins.
- Get recyclability information and confidence scores.
- Maintain a history of previous scans.

### 🌍 Eco Community
Connect with people who care about the environment.

- Create and join environmental communities.
- Support public and private groups.
- Share discussions and announcements.
- Collaborate on sustainability initiatives.

### 🧹 Community Cleaning Drives
Turn environmental awareness into real-world action.

- Create and participate in cleaning drives.
- Manage event registrations.
- Track attendance.
- Submit before-and-after activity evidence.
- Support organizer verification and participation rewards.

### 🏆 Rewards & Gamification
Make sustainable actions more engaging.

- Earn points through environmental activities.
- Participate in challenges.
- Unlock badges and achievements.
- Explore rewards.
- Compare individual and community leaderboards.

### 📍 Nearby Activities
Discover environmental activities around you.

- Explore nearby communities and cleaning events.
- Search by city or location.
- View activities based on geographical proximity.
- Access a list-based experience when map integration is unavailable.

### 📚 Recycling Guides
Learn how to manage different types of waste.

- Understand waste segregation.
- Explore recycling and composting.
- Learn about electronic waste disposal.
- Improve environmental awareness through educational content and quizzes.

### 🛡️ Admin Dashboard
Support platform management and moderation.

- Manage users and communities.
- Review submitted activity evidence.
- Moderate platform content.
- Monitor platform activity and statistics.

---

## 🛠️ Tech Stack

| Category | Technology |
|---|---|
| Frontend | Next.js, React |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Backend | Next.js API Routes |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| AI Integration | Google Gemini Vision |
| Maps | Google Maps API (optional) |
| Deployment | Vercel |
| Version Control | Git & GitHub |

---

## ⚙️ Getting Started

Follow these steps to run EcoSort on your local machine.

### Prerequisites

Make sure you have the following installed:

- [Node.js](https://nodejs.org/) – Version 20.6 or later (LTS recommended).
- npm – Included with Node.js.
- [Git](https://git-scm.com/).
- A Supabase account.
- A Google AI Studio API key for Gemini.

### 1. Clone the repository

```bash
git clone https://github.com/PayalChaurasia/Ecosort-v1.git
```

### 2. Navigate to the project directory

```bash
cd Ecosort-v1
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a file named `.env.local` in the root directory of the project.

Add the following configuration:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Google Gemini AI
GEMINI_API_KEY=

# Optional Configuration
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Add your actual credentials to the appropriate variables.

### Environment Variables Explained

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL of your Supabase project. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public Supabase key used by the application. |
| `SUPABASE_SERVICE_ROLE_KEY` | Privileged server-side Supabase key. |
| `GEMINI_API_KEY` | API key used for AI-powered waste image analysis. |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Optional key for Google Maps functionality. |
| `NEXT_PUBLIC_APP_URL` | Base URL of the application. |

**Important:** The Supabase service-role key and Gemini API key must remain private and must never be exposed in client-side code.

### 5. Start the development server

```bash
npm run dev
```

Open your browser and visit:

```text
http://localhost:3000
```

You should now be able to access the local EcoSort application.

---

## 🧩 How EcoSort Works

The platform brings together three important parts of sustainable waste management:

1. **Identify:** AI analyzes uploaded waste images and helps users understand what they are dealing with.
2. **Act:** Users receive disposal guidance and can participate in environmental communities and cleaning drives.
3. **Engage:** Points, challenges, badges, and leaderboards encourage continued participation.

The goal is to connect technology with meaningful environmental action.

---

## 🔐 Security & Configuration

- Keep `.env.local` out of version control.
- Never commit private API keys or credentials.
- Keep privileged database operations on the server.
- Configure appropriate Supabase Row Level Security (RLS) policies.
- Validate user inputs and uploaded files.
- Use secure authentication and authorization practices.

---

## 🚧 Current Limitations & Notes

- AI scanning requires a valid Gemini API key.
- Authentication and database functionality require valid Supabase configuration.
- Nearby map functionality requires a Google Maps API key.
- Some features may be unavailable until the required services and database configuration are set up.
- Actual feature availability depends on the current deployment and backend configuration.

---

## 🌱 Our Vision

We believe that building a sustainable future starts with small, consistent actions.

EcoSort aims to make those actions easier by combining artificial intelligence, environmental education, community collaboration, and technology-driven engagement.

Our goal is simple: help people make better waste-management decisions and turn individual efforts into collective environmental impact.

**Think smarter. Sort better. Build a greener future.**

---

## 👩‍💻 Project Details

| Detail | Information |
|---|---|
| Project Name | EcoSort |
| Domain | Artificial Intelligence & Sustainability |
| Live Application | [ecosort-v1.vercel.app](https://ecosort-v1.vercel.app/) |
| GitHub Repository | [PayalChaurasia/Ecosort-v1](https://github.com/PayalChaurasia/Ecosort-v1) |

---

<p align="center">
  <b>Built with 💚 for a cleaner and more sustainable tomorrow.</b>
</p>
