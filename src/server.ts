import express from "express";
import cors from "cors";
import { v4 as uuid } from "uuid";
import { z } from "zod";
import { supabase, hasSupabaseConfig } from "./supabase";
import { generateText, hasLLM } from "./llm";

const app = express();
app.use(cors());
app.use(express.json());

type UserRole = "admin" | "manager" | "agent";

const users: Array<{ id: string; email: string; role: UserRole }> = [
  { id: uuid(), email: "admin@brand.com", role: "admin" },
  { id: uuid(), email: "manager@brand.com", role: "manager" }
];

const templates: Array<{
  id: string;
  channel: "email" | "instagram" | "whatsapp";
  name: string;
  status: "draft" | "submitted" | "approved" | "rejected";
  body: string;
  category?: "UTILITY" | "MARKETING" | "AUTHENTICATION";
  templateType?: "BASIC" | "LIMITED_TIME_OFFER" | "CAROUSEL";
  variables?: string[];
  images?: string[];
  createdAt?: string;
}> = [
    {
      id: uuid(),
      channel: "whatsapp",
      name: "Renewal Reminder - 7 Days",
      status: "approved",
      body: "Hi {{1}}, your {{2}} plan renews in 7 days. Use code {{3}} for 10% off your renewal!",
      category: "UTILITY",
      templateType: "BASIC",
      variables: ["name", "plan", "code"],
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuid(),
      channel: "whatsapp",
      name: "Trial Conversion Offer",
      status: "approved",
      body: "Thanks for trying {{1}}! Your trial ends in {{2}} days. Upgrade now and save 20% on your first month. Use code: {{3}}",
      category: "MARKETING",
      templateType: "LIMITED_TIME_OFFER",
      variables: ["service", "days", "code"],
      createdAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuid(),
      channel: "whatsapp",
      name: "Payment Failed Notification",
      status: "approved",
      body: "Hi {{1}}, we couldn't process your payment for {{2}}. Please update your payment method to continue your subscription.",
      category: "UTILITY",
      templateType: "BASIC",
      variables: ["name", "plan"],
      createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuid(),
      channel: "whatsapp",
      name: "Winback Special Offer",
      status: "approved",
      body: "We miss you, {{1}}! Come back and get {{2}} months free. Limited time offer expires {{3}}. Reactivate now!",
      category: "MARKETING",
      templateType: "LIMITED_TIME_OFFER",
      variables: ["name", "months", "date"],
      createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuid(),
      channel: "whatsapp",
      name: "Appointment Reminder",
      status: "approved",
      body: "Reminder: Your appointment with {{1}} is scheduled for {{2}} at {{3}}. Please confirm or reschedule if needed.",
      category: "UTILITY",
      templateType: "BASIC",
      variables: ["provider", "date", "time"],
      createdAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuid(),
      channel: "whatsapp",
      name: "Service Completion Confirmation",
      status: "approved",
      body: "Your service with {{1}} is complete! We'd love your feedback. Rate your experience and get {{2}} off your next booking.",
      category: "UTILITY",
      templateType: "BASIC",
      variables: ["service", "discount"],
      createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuid(),
      channel: "whatsapp",
      name: "Upgrade to Annual Plan",
      status: "approved",
      body: "Upgrade to annual {{1}} plan and save {{2}}! Limited time: Get {{3}} months free when you switch today.",
      category: "MARKETING",
      templateType: "LIMITED_TIME_OFFER",
      variables: ["plan", "savings", "months"],
      createdAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuid(),
      channel: "whatsapp",
      name: "Usage Reminder",
      status: "approved",
      body: "Hi {{1}}, you haven't used your {{2}} subscription benefits this month. Don't miss out! Book your next session now.",
      category: "MARKETING",
      templateType: "BASIC",
      variables: ["name", "service"],
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuid(),
      channel: "whatsapp",
      name: "Product Showcase Carousel",
      status: "approved",
      body: "Check out our featured services this month: {{1}}, {{2}}, and {{3}}. Swipe to see details and book your favorite!",
      category: "MARKETING",
      templateType: "CAROUSEL",
      variables: ["service1", "service2", "service3"],
      images: ["https://placehold.co/600x300?text=Service+1"],
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuid(),
      channel: "whatsapp",
      name: "Loyalty Points Update",
      status: "approved",
      body: "Great news {{1}}! You've earned {{2}} loyalty points. You now have {{3}} total points. Redeem them for discounts!",
      category: "UTILITY",
      templateType: "BASIC",
      variables: ["name", "earned", "total"],
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuid(),
      channel: "whatsapp",
      name: "Holiday Special Offer",
      status: "approved",
      body: "🎉 Holiday Special! Get {{1}}% off on all plans. Use code {{2}} at checkout. Offer valid until {{3}}. Happy holidays!",
      category: "MARKETING",
      templateType: "LIMITED_TIME_OFFER",
      variables: ["discount", "code", "date"],
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuid(),
      channel: "whatsapp",
      name: "Subscription Expired",
      status: "approved",
      body: "Hi {{1}}, your {{2}} subscription expired on {{3}}. Renew now to continue enjoying our services without interruption.",
      category: "UTILITY",
      templateType: "BASIC",
      variables: ["name", "plan", "date"],
      createdAt: new Date().toISOString()
    }
  ];

const campaigns: Array<{
  id: string;
  name: string;
  channel: string;
  segment: string;
  templateId?: string;
  status: "draft" | "scheduled" | "live" | "paused";
  scheduledFor?: string;
  createdAt?: string;
}> = [
  {
    id: uuid(),
    name: "Renewal Reminder - 7 Days",
    channel: "whatsapp",
    segment: "Renewing in 7-10 days",
    templateId: templates[0]?.id,
    status: "scheduled",
    scheduledFor: "Tomorrow 10:00 AM",
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: uuid(),
    name: "Free Trial Conversion - Day 10",
    channel: "whatsapp",
    segment: "Trial users on day 10",
    templateId: templates[0]?.id,
    status: "live",
    scheduledFor: "Live since Monday",
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: uuid(),
    name: "Winback - Lapsed 30 Days",
    channel: "whatsapp",
    segment: "Churn risk score > 0.7",
    templateId: templates[0]?.id,
    status: "draft",
    createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: uuid(),
    name: "Weekly Engagement Nudge",
    channel: "whatsapp",
    segment: "Active subscribers",
    templateId: templates[0]?.id,
    status: "live",
    scheduledFor: "Recurring weekly",
    createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: uuid(),
    name: "Loyalty Upgrade Offer",
    channel: "whatsapp",
    segment: "Monthly plan subscribers",
    templateId: templates[0]?.id,
    status: "scheduled",
    scheduledFor: "Next Friday 2:00 PM",
    createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
  }
];

// --- AI agent stubs and shared dummy data ---
type Agent = "content_creator" | "campaign_composer" | "dashboard_reporter";

const dummyCustomers = [
  {
    id: "c1",
    name: "Dr. Hardik Kapadia",
    company: "SmileBriteOrthodontics",
    owner: "Venkata Prasad Sridhar",
    email: "DrK@smilebriteortho.com",
    phone: "+16825616997",
    mobile: "--",
    workPhone: "--",
    location: "--",
    description: "--",
    emailOptOut: "--",
    lastModified: "Nov 02, 02:32 PM",
    segment: "Open Pipeline Record",
    status: "Active"
  },
  {
    id: "c2",
    name: "Aisha Patel",
    company: "TechFlow Inc",
    owner: "Sarah Jones",
    email: "aisha@example.com",
    phone: "+1 555 201 1100",
    mobile: "+1 555 999 8888",
    workPhone: "+1 555 201 1100",
    location: "San Francisco, CA",
    description: "Key decision maker for Q4 renewal.",
    emailOptOut: "No",
    lastModified: "Dec 10, 10:00 AM",
    segment: "Renewal in 7d",
    status: "Active"
  },
  {
    id: "c3",
    name: "Diego Ramirez",
    company: "Solaris Systems",
    owner: "Mike Chen",
    email: "diego@example.com",
    phone: "+1 555 220 3344",
    mobile: "--",
    workPhone: "+1 555 220 3344",
    location: "Austin, TX",
    description: "Interested in WhatsApp integration.",
    emailOptOut: "No",
    lastModified: "Dec 12, 04:15 PM",
    segment: "Churn risk 0.7",
    status: "At-risk"
  }
];

const notes: Array<{
  id: string;
  customerId: string;
  content: string;
  createdAt: string;
}> = [];

const timelines: Array<{
  id: string;
  customerId: string;
  type: string;
  description: string;
  createdAt: string;
}> = [
  {
    id: uuid(),
    customerId: "c1",
    type: "status_change",
    description: "Status updated to Active and added to Open Pipeline Record.",
    createdAt: "2024-11-02T14:32:00Z"
  },
  {
    id: uuid(),
    customerId: "c2",
    type: "campaign",
    description: "Included in Renewal in 7d campaign (Email + WhatsApp).",
    createdAt: "2024-12-10T10:05:00Z"
  },
  {
    id: uuid(),
    customerId: "c3",
    type: "integration",
    description: "Marked as interested in WhatsApp integration during discovery call.",
    createdAt: "2024-12-12T16:20:00Z"
  }
];

const conversations: Array<{
  id: string;
  customerId: string;
  channel: "email" | "whatsapp" | "instagram";
  subject: string;
  snippet: string;
  lastAt: string;
}> = [
  {
    id: uuid(),
    customerId: "c1",
    channel: "email",
    subject: "Aligner plan renewal options",
    snippet: "We can extend your current plan by 6 months with the same pricing...",
    lastAt: "2024-11-02T15:10:00Z"
  },
  {
    id: uuid(),
    customerId: "c2",
    channel: "whatsapp",
    subject: "Renewal nudge",
    snippet: "Hi Aisha, your TechFlow subscription renews next week...",
    lastAt: "2024-12-10T11:00:00Z"
  }
];

const dummyTemplates = {
  email: [
    { name: "Renewal reminder", body: "Hi {{name}}, renew before {{date}}." },
    { name: "Winback offer", body: "We saved your preferences, come back!" }
  ],
  whatsapp: [
    { name: "Renewal WA", body: "Your plan renews soon. Need help?" },
    { name: "Winback WA", body: "Tap to reactivate with 10% off." }
  ],
  instagram: [{ name: "DM Winback", body: "We kept your spot. Rejoin?" }]
};

function respondFromAgent(agent: Agent, payload: unknown) {
  return {
    agent,
    correlationId: uuid(),
    payload,
    meta: { generatedAt: new Date().toISOString() }
  };
}

async function persistCampaign(campaign: {
  id: string;
  name: string;
  channel: string;
  segment: string;
  status: "draft" | "scheduled" | "live" | "paused";
}) {
  if (!supabase) return;
  try {
    await supabase.from("campaigns").insert({
      id: campaign.id,
      name: campaign.name,
      channel: campaign.channel,
      segment: campaign.segment,
      status: campaign.status
    });
  } catch {
    // ignore if table not present
  }
}

async function fetchCustomersPreview(limit = 5) {
  // For now, just return dummy data as we are enhancing the in-memory model
  return dummyCustomers.slice(0, limit);
}

app.get("/customers", (_req, res) => res.json(dummyCustomers));

app.get("/customers/:id", (req, res) => {
  const customer = dummyCustomers.find((c) => c.id === req.params.id);
  if (!customer) return res.status(404).json({ error: "Customer not found" });
  res.json(customer);
});

app.get("/customers/:id/notes", (req, res) => {
  const customerNotes = notes.filter((n) => n.customerId === req.params.id);
  res.json(customerNotes);
});

app.post("/customers/:id/notes", (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: "Content required" });

  const note = {
    id: uuid(),
    customerId: req.params.id,
    content,
    createdAt: new Date().toISOString()
  };
  notes.push(note);
  res.status(201).json(note);
});

app.get("/customers/:id/timeline", (req, res) => {
  const items = timelines
    .filter((t) => t.customerId === req.params.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(items);
});

app.get("/customers/:id/conversations", (req, res) => {
  const items = conversations
    .filter((c) => c.customerId === req.params.id)
    .sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  res.json(items);
});

app.get("/health", (_req, res) => res.json({ ok: true }));

app.get("/supabase/health", async (_req, res) => {
  if (!supabase) {
    return res
      .status(500)
      .json({ ok: false, error: "Supabase env vars not set" });
  }
  try {
    // Minimal call that does not depend on app tables; metadata table is safe to query.
    const { error } = await supabase.from("pg_catalog.pg_tables").select("tablename").limit(1);
    if (error) {
      return res.status(500).json({ ok: false, error: error.message });
    }
    return res.json({ ok: true });
  } catch (err) {
    return res
      .status(500)
      .json({ ok: false, error: (err as Error).message ?? "unknown error" });
  }
});

app.get("/users", (_req, res) => res.json(users));

app.post("/users", (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    role: z.enum(["admin", "manager", "agent"])
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues });
  }
  const user = { id: uuid(), ...parsed.data };
  users.push(user);
  res.status(201).json(user);
});

app.get("/templates", (_req, res) => {
  // Filter to WhatsApp only for now
  const whatsappTemplates = templates.filter((t) => t.channel === "whatsapp");
  res.json(whatsappTemplates);
});

app.get("/templates/:id", (req, res) => {
  const template = templates.find((t) => t.id === req.params.id);
  if (!template) return res.status(404).json({ error: "Template not found" });
  res.json(template);
});

// AI-assisted WhatsApp template creation
app.post("/templates/whatsapp/ai-generate", async (req, res) => {
  const schema = z.object({
    prompt: z.string().min(3),
    category: z.enum(["UTILITY", "MARKETING", "AUTHENTICATION"]).optional(),
    variables: z.array(z.string()).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues });
  }

  const { prompt, category = "UTILITY", variables = [] } = parsed.data;

  let generatedContent = "";
  let generatedImages: string[] = [];

  if (hasLLM) {
    try {
      generatedContent = await generateText({
        prompt: `Create a WhatsApp Business message template for: ${prompt}. 
Category: ${category}. 
Include placeholders like {{1}}, {{2}} for variables: ${variables.join(", ")}.
Keep it concise, friendly, and compliant with WhatsApp Business policy.`,
        system: "You are a WhatsApp Business message template writer. Create clear, compliant templates."
      });
      // Generate image suggestions (placeholder URLs for now)
      generatedImages = ["https://placehold.co/600x300?text=AI+Generated+Image"];
    } catch {
      generatedContent = `Hi {{name}}, ${prompt}. Use code {{code}} for your offer.`;
    }
  } else {
    generatedContent = `Hi {{name}}, ${prompt}. Use code {{code}} for your offer.`;
    generatedImages = ["https://placehold.co/600x300"];
  }

  const template = {
    id: uuid(),
    channel: "whatsapp" as const,
    name: `AI: ${prompt.substring(0, 30)}`,
    body: generatedContent,
    status: "draft" as const,
    category,
    variables,
    images: generatedImages,
    createdAt: new Date().toISOString()
  };

  templates.push(template);
  res.status(201).json(template);
});

app.post("/templates", (req, res) => {
  const schema = z.object({
    channel: z.enum(["email", "instagram", "whatsapp"]),
    name: z.string().min(3),
    body: z.string().min(3),
    status: z.enum(["draft", "submitted", "approved", "rejected"]).default("draft"),
    category: z.enum(["UTILITY", "MARKETING", "AUTHENTICATION"]).optional(),
    templateType: z.enum(["BASIC", "LIMITED_TIME_OFFER", "CAROUSEL"]).optional(),
    variables: z.array(z.string()).optional(),
    images: z.array(z.string()).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues });
  }
  const template = { 
    id: uuid(), 
    ...parsed.data,
    createdAt: new Date().toISOString()
  };
  templates.push(template);
  res.status(201).json(template);
});

// Submit template for Meta approval
app.post("/templates/:id/submit", (req, res) => {
  const template = templates.find((t) => t.id === req.params.id);
  if (!template) return res.status(404).json({ error: "Template not found" });
  if (template.channel !== "whatsapp") {
    return res.status(400).json({ error: "Only WhatsApp templates can be submitted" });
  }
  template.status = "submitted";
  res.json(template);
});

// Approve/reject template (simulating Meta approval)
app.post("/templates/:id/approve", (req, res) => {
  const template = templates.find((t) => t.id === req.params.id);
  if (!template) return res.status(404).json({ error: "Template not found" });
  template.status = "approved";
  res.json(template);
});

app.post("/templates/:id/reject", (req, res) => {
  const template = templates.find((t) => t.id === req.params.id);
  if (!template) return res.status(404).json({ error: "Template not found" });
  template.status = "rejected";
  res.json(template);
});

app.get("/campaigns", (_req, res) => res.json(campaigns));

app.get("/campaigns/:id", (req, res) => {
  const campaign = campaigns.find((c) => c.id === req.params.id);
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  res.json(campaign);
});

app.post("/campaigns", (req, res) => {
  const schema = z.object({
    name: z.string().min(3),
    channel: z.enum(["whatsapp"]), // WhatsApp only for now
    segment: z.string(),
    templateId: z.string().optional(),
    csvFile: z.string().optional(), // Base64 or filename
    timezone: z.string().optional(),
    schedule: z.string().optional(), // ISO datetime
    status: z.enum(["draft", "scheduled", "live", "paused"]).default("draft")
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues });
  }
  
  // Validate template is approved if provided
  if (parsed.data.templateId) {
    const template = templates.find((t) => t.id === parsed.data.templateId);
    if (!template) {
      return res.status(400).json({ error: "Template not found" });
    }
    if (template.status !== "approved") {
      return res.status(400).json({ 
        error: "Template must be approved before creating campaign",
        templateStatus: template.status 
      });
    }
  }

  const campaign = { 
    id: uuid(), 
    ...parsed.data,
    createdAt: new Date().toISOString()
  };
  campaigns.push(campaign);
  res.status(201).json(campaign);
});

// --- AI agent endpoints ---
app.post("/ai/content", (req, res) => {
  const schema = z.object({
    channels: z.array(z.enum(["email", "whatsapp", "instagram"])).min(1),
    prompt: z.string().min(3),
    variables: z.record(z.string()).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues });
  }

  const { channels, prompt } = parsed.data;

  // content creator agent drafts channel-specific copy
  const drafts = channels.map((ch) => {
    const baseTemplate =
      (dummyTemplates as Record<string, Array<{ name: string; body: string }>>)[
      ch
      ]?.[0] ?? { name: "Generic", body: "Hello {{name}}" };
    return {
      channel: ch,
      template: baseTemplate,
      generatedCopy: `Draft for ${ch}: ${prompt}`,
      images: ch === "email" || ch === "instagram" ? ["https://placehold.co/600x300"] : []
    };
  });

  return res.json(respondFromAgent("content_creator", { drafts, prompt }));
});

app.post("/ai/campaign", async (req, res) => {
  const schema = z.object({
    prompt: z.string().min(3),
    targetSegments: z.array(z.string()).optional(),
    channels: z.array(z.enum(["email", "whatsapp", "instagram"])).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues });
  }
  const { prompt, targetSegments } = parsed.data;

  // WhatsApp only for now
  const channel = "whatsapp";

  let llmSummary: string | null = null;
  if (hasLLM) {
    try {
      llmSummary = await generateText({
        prompt: `Summarize a WhatsApp campaign with target segments: ${targetSegments?.join(", ") ?? "AI suggested"}, objective: ${prompt}`,
        system: "You are a concise campaign planner. Provide 2-3 bullet summary."
      });
    } catch {
      llmSummary = null;
    }
  }

  // campaign composer agent coordinates with content creator agent for copy suggestions
  const contentResponse = respondFromAgent("content_creator", {
    drafts: [{
      channel: "whatsapp",
      snippet: `Suggested copy for WhatsApp based on: ${prompt}`
    }]
  });

  const campaignDraft = {
    id: uuid(),
    name: `AI Campaign: ${prompt.substring(0, 32)}`,
    channel,
    segment: targetSegments?.[0] ?? "AI suggested audience",
    schedule: "later",
    contentPreview: contentResponse.payload,
    summary: llmSummary
  };

  const stored = {
    id: campaignDraft.id,
    name: campaignDraft.name,
    channel: campaignDraft.channel,
    segment: campaignDraft.segment,
    status: "draft" as const
  };
  campaigns.push(stored);
  await persistCampaign(stored);

  return res.json(
    respondFromAgent("campaign_composer", {
      draft: campaignDraft,
      composedFrom: prompt,
      linkedContent: contentResponse
    })
  );
});

app.post("/ai/dashboard", async (req, res) => {
  const schema = z.object({
    prompt: z.string().min(3)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues });
  }

  // dashboard reporting agent can pull from supabase if configured; otherwise uses dummy data
  const source = hasSupabaseConfig ? "supabase" : "dummy";

  const charts = [
    { type: "line", title: "MRR trend", data: [12000, 12500, 13100, 13800] },
    { type: "bar", title: "Churn by segment", data: [8, 6, 5, 4] },
    { type: "pie", title: "Channel attribution", data: [40, 35, 25] }
  ];

  let insights = [
    "Renewal segment shows uplift after WhatsApp nudges.",
    "Churn highest in legacy monthly plan.",
    "Email + WhatsApp combos outperform single-channel by 18% CTR."
  ];

  if (hasLLM) {
    try {
      const llm = await generateText({
        prompt: `Given the prompt "${parsed.data.prompt}", produce 3 concise insights using the following dummy stats: ${JSON.stringify(
          charts
        )}`,
        system:
          "You are a data analyst. Return 3 bullet insights, short and actionable."
      });
      insights = llm.split("\n").filter((x) => x.trim()).slice(0, 3);
    } catch {
      // keep fallback insights
    }
  }

  const customersPreview = await fetchCustomersPreview(2);

  return res.json(
    respondFromAgent("dashboard_reporter", {
      prompt: parsed.data.prompt,
      source,
      charts,
      insights,
      customersPreview
    })
  );
});

const port = process.env.PORT || 4000;
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`API listening on ${port}`);
});

