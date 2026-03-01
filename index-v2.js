require("dotenv").config({ path: __dirname + "/.env" });
const express = require('express');
const app = express();
const port = process.env.PORT || 4000;
const { twitterClient } = require("./twitterClientv2.js");
const CronJob = require("cron").CronJob;

// Configure middleware
app.use(express.json());

// In-memory storage for message tracking
// In a production app, you'd want to use a database
const messageStore = {
  processed: new Set(),
  tagged: {}
};

// FAQs and resources to respond with
const faqs = [
  {
    keywords: ['pricing', 'cost', 'subscription', 'pay'],
    response: "Our pricing starts at $9.99/month for the basic plan. For more details, visit example.com/pricing"
  },
  {
    keywords: ['login', 'sign in', 'password', 'forgot'],
    response: "Having trouble logging in? Visit our help center at example.com/help or reset your password at example.com/reset"
  },
  {
    keywords: ['feature', 'how to', 'tutorial'],
    response: "Check out our tutorials at example.com/tutorials for step-by-step guides on all our features!"
  },
  // Add more FAQs as needed
];

// Tag definitions for message prioritization
const tags = {
  URGENT: { priority: 1, keywords: ['urgent', 'emergency', 'asap', 'immediately'] },
  SUPPORT: { priority: 2, keywords: ['help', 'support', 'issue', 'problem', 'error'] },
  FEEDBACK: { priority: 3, keywords: ['feedback', 'suggestion', 'improve'] },
  GENERAL: { priority: 4, keywords: [] } // Default tag
};

// Auto-reply to DMs
async function handleDirectMessages() {
  try {
    console.log("Checking for new DMs...");
    
    // Get user ID for the authenticated account
    const user = await twitterClient.v2.me();
    const userId = user.data.id;
    
    // Use the correct method to get DMs based on Twitter API v2
    // Note: In Twitter API v2, DM endpoints work differently
    const dmEvents = await twitterClient.v2.listDmEvents();
    
    if (!dmEvents || !dmEvents.events) {
      console.log("No DMs found or unable to access DMs");
      return;
    }
    
    for (const event of dmEvents.events) {
      // Skip already processed messages and messages sent by us
      if (messageStore.processed.has(event.id) || event.sender_id === userId) {
        continue;
      }
      
      console.log(`Processing DM: ${event.id}`);
      
      // Get the message text from the event
      const messageText = event.text || ""; // Adjust based on actual structure
      
      // Determine the appropriate response based on message content
      const response = generateResponse(messageText);
      
      // Tag and prioritize the message
      const appliedTag = tagMessage({ id: event.id, text: messageText });
      
      // Reply to the DM
      await twitterClient.v2.sendDmToParticipant({
        participant_id: event.sender_id,
        text: response
      });
      
      console.log(`Replied to DM ${event.id} with tag: ${appliedTag}`);
      
      // Mark as processed
      messageStore.processed.add(event.id);
    }
  } catch (e) {
    console.error("Error handling DMs:", e);
  }
}

// Auto-reply to mentions
async function handleMentions() {
  try {
    console.log("Checking for new mentions...");
    
    // Get user ID for the authenticated account
    const user = await twitterClient.v2.me();
    const userId = user.data.id;
    
    // Get recent mentions
    const mentions = await twitterClient.v2.userMentionTimeline(userId, {
      max_results: 10,
      "tweet.fields": ["created_at", "author_id", "conversation_id"]
    });
    
    if (!mentions || !mentions.data) {
      console.log("No mentions found");
      return;
    }
    
    for (const mention of mentions.data) {
      // Skip already processed mentions
      if (messageStore.processed.has(mention.id)) {
        continue;
      }
      
      console.log(`Processing mention: ${mention.id}`);
      
      // Determine the appropriate response based on tweet content
      const response = generateResponse(mention.text);
      
      // Tag and prioritize the message
      const appliedTag = tagMessage(mention);
      
      // Reply to the mention
      await twitterClient.v2.reply(
        response,
        mention.id
      );
      
      console.log(`Replied to mention ${mention.id} with tag: ${appliedTag}`);
      
      // Mark as processed
      messageStore.processed.add(mention.id);
    }
  } catch (e) {
    console.error("Error handling mentions:", e);
  }
}

// Generate response based on message content
function generateResponse(text) {
  // Check if any FAQ keywords match
  for (const faq of faqs) {
    if (faq.keywords.some(keyword => text.toLowerCase().includes(keyword))) {
      return faq.response;
    }
  }
  
  // Default response if no FAQ matches
  return "Thanks for reaching out! Our team will get back to you shortly.";
}

// Tag and prioritize messages
function tagMessage(message) {
  const text = message.text.toLowerCase();
  let appliedTag = "GENERAL";
  let highestPriority = Number.MAX_SAFE_INTEGER;
  
  // Find the most relevant tag based on priority
  for (const [tagName, tagInfo] of Object.entries(tags)) {
    if (tagInfo.keywords.some(keyword => text.includes(keyword)) && 
        tagInfo.priority < highestPriority) {
      appliedTag = tagName;
      highestPriority = tagInfo.priority;
    }
  }
  
  // Store the tag with the message ID
  messageStore.tagged[message.id] = appliedTag;
  
  return appliedTag;
}

// Function to get all tagged messages sorted by priority
function getPrioritizedMessages() {
  return Object.entries(messageStore.tagged)
    .map(([id, tag]) => ({ id, tag, priority: tags[tag].priority }))
    .sort((a, b) => a.priority - b.priority);
}

// Schedule jobs to run at regular intervals
const dmCheckJob = new CronJob("0 */5 * * * *", async () => {
  handleDirectMessages();
});

const mentionsCheckJob = new CronJob("0 */10 * * * *", async () => {
  handleMentions();
});

// API endpoint to get prioritized messages
app.get('/api/messages', (req, res) => {
  const prioritizedMessages = getPrioritizedMessages();
  res.json(prioritizedMessages);
});

// API endpoint to mark a message as processed
app.post('/api/messages/:id/process', (req, res) => {
  const { id } = req.params;
  messageStore.processed.add(id);
  delete messageStore.tagged[id];
  res.json({ success: true });
});

// Start the cron jobs
dmCheckJob.start();
mentionsCheckJob.start();

// Optional: Keep the original tweet functionality
const tweetJob = new CronJob("30 * * * * *", async () => {
  try {
    console.log("Sending scheduled tweet");
    await twitterClient.v2.tweet("Hello, this is an automated update!");
    console.log("Tweet sent");
  } catch (e) {
    console.error("Error sending tweet:", e);
  }
});

// Comment this out if you don't want the original tweet functionality
// tweetJob.start();

// Start the server
app.listen(port, () => {
  console.log(`Twitter bot server listening on port ${port}`);
  console.log("Auto-reply to DMs: Every 5 minutes");
  console.log("Auto-reply to mentions: Every 10 minutes");
});