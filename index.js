/**
 * Twitter Bot using Standard v1.1 API with twitter-api-v2 package
 * 
 * This implementation uses only the Twitter standard v1.1 API endpoints
 * for auto-replying to DMs, mentions, and other functionalities.

------Requirements-------
1. Auto-Reply to DM
2. Auto reply mentions
3. Respond with Relevant FAQs or Resources
4. Prioritize and Tag Messages
*/

require("dotenv").config({ path: __dirname + "/.env" });
const express = require('express');
const app = express();
const port = process.env.PORT || 4000;
const CronJob = require("cron").CronJob;
const { twitterClient } = require("./twitterClient.js");
app.use(express.json());

// In-memory storage for message tracking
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
    keywords: ['hello', 'hi', 'greetings'],
    response: "Hello there! thanks for reach us, today how may we assist you?"
  },
  {
    keywords: ['feature', 'how to', 'tutorial'],
    response: "Check out our tutorials at example.com/tutorials for step-by-step guides on all our features!"
  }
  // Add more FAQs as needed
];

// Tag definitions for message prioritization
const tags = {
  URGENT: { priority: 1, keywords: ['urgent', 'emergency', 'asap', 'immediately'] },
  SUPPORT: { priority: 2, keywords: ['help', 'support', 'issue', 'problem', 'error'] },
  FEEDBACK: { priority: 3, keywords: ['feedback', 'suggestion', 'improve'] },
  GENERAL: { priority: 4, keywords: [] } // Default tag
};

/**
 * Auto-reply to Direct Messages using v1.1 API
 */
async function handleDirectMessages() {
  try {
    console.log("Checking for new DMs...");
    
    // First get the current user ID (needed to filter out our own messages)
    const userData = await twitterClient.v1.verifyCredentials();
    const myUserId = userData.id_str;
    console.log(`Authenticated as: ${userData.screen_name} (${myUserId})`);
    
    // Try to get direct messages using the v1.1 API with generic API call
    try {
      // Use the generic API call method that should work with any version
      console.log("Retrieving DMs using v1.1 endpoint...");
      
      // Try the DM events list endpoint first (newer v1.1 API)
      let dmEvents;
      try {
        dmEvents = await twitterClient.v1.get('direct_messages/events/list');
        console.log("Successfully retrieved DMs using events/list endpoint");
        
        // Process the events format
        if (dmEvents.events && Array.isArray(dmEvents.events)) {
          console.log(`Found ${dmEvents.events.length} DM events`);
          
          for (const event of dmEvents.events) {
            // Skip already processed messages
            if (messageStore.processed.has(event.id)) {
              continue;
            }
            
            // Skip messages sent by us (in events format, check message_create.sender_id)
            if (event.message_create && event.message_create.sender_id === myUserId) {
              continue;
            }
            
            // Process the message if it's a message_create event
            if (event.type === 'message_create') {
              const messageId = event.id;
              const senderId = event.message_create.sender_id;
              const messageText = event.message_create.message_data.text;
              
              await processAndRespondToDM(messageId, senderId, messageText);
            }
          }
        }
      } catch (eventsError) {
        console.log("Events/list endpoint failed:", eventsError.message);
        
        // Fall back to the traditional direct_messages endpoint
        try {
          const dms = await twitterClient.v1.get('direct_messages');
          console.log("Successfully retrieved DMs using traditional endpoint");
          
          // Process the traditional format
          if (Array.isArray(dms)) {
            console.log(`Found ${dms.length} DMs`);
            
            for (const message of dms) {
              // Skip already processed messages
              if (messageStore.processed.has(message.id_str)) {
                continue;
              }
              
              // Skip messages sent by us
              if (message.sender_id_str === myUserId) {
                continue;
              }
              
              await processAndRespondToDM(message.id_str, message.sender_id_str, message.text);
            }
          }
        } catch (traditionalError) {
          console.log("Traditional DM endpoint failed:", traditionalError.message);
          throw new Error("All DM retrieval methods failed");
        }
      }
    } catch (error) {
      console.error("Error retrieving DMs:", error.message);
      console.log("This could be due to insufficient permissions or API limitations");
    }
  } catch (error) {
    console.error("Error handling DMs:", error.message);
    
    // Specific handling for rate limit errors
    if (error.code === 429 || error.rateLimit || (error.message && error.message.includes('rate limit'))) {
      console.log("Rate limit exceeded. The bot will try again after waiting.");
    }
  }
}

/**
 * Process and respond to a direct message
 */
async function processAndRespondToDM(messageId, senderId, messageText) {
  try {
    console.log(`Processing DM: ${messageId}`);
    
    // Determine the appropriate response based on message content
    const response = generateResponse(messageText);
    
    // Tag and prioritize the message
    const appliedTag = tagMessage({ id: messageId, text: messageText });
    
    // Send a reply using the v1.1 API
    let replySuccess = false;
    
    try {
      // Use the generic API call method for DM sending
      await twitterClient.v1.post('direct_messages/events/new', {
        event: {
          type: "message_create",
          message_create: {
            target: { recipient_id: senderId },
            message_data: { text: response }
          }
        }
      });
      replySuccess = true;
    } catch (eventsSendError) {
      console.log("Failed to send DM using events/new endpoint:", eventsSendError.message);
      
      // Fall back to traditional direct_messages/new endpoint
      try {
        await twitterClient.v1.post('direct_messages/new', {
          user_id: senderId,
          text: response
        });
        replySuccess = true;
      } catch (traditionalSendError) {
        console.error("All DM reply methods failed:", traditionalSendError.message);
        replySuccess = false;
      }
    }
    
    if (replySuccess) {
      console.log(`Replied to DM ${messageId} with tag: ${appliedTag}`);
      
      // Mark as processed
      messageStore.processed.add(messageId);
    } else {
      console.log(`Failed to reply to DM ${messageId}`);
    }
  } catch (error) {
    console.error("Error processing and responding to DM:", error.message);
  }
}

/**
 * Auto-reply to mentions using v1.1 API
 */
async function handleMentions() {
  try {
    console.log("Checking for new mentions...");
    
    // First get the current user data
    const userData = await twitterClient.v1.verifyCredentials();
    const myScreenName = userData.screen_name;
    console.log(`Authenticated as: ${myScreenName} (${userData.id_str})`);
    
    // Get recent mentions using the generic v1.1 API call
    try {
      const mentions = await twitterClient.v1.get('statuses/mentions_timeline', {
        count: 10,
        tweet_mode: 'extended' // To get full text of tweets
      });
      
      if (!mentions || mentions.length === 0) {
        console.log("No mentions found");
        return;
      }
      
      console.log(`Found ${mentions.length} mentions`);
      
      // Process each mention
      for (const mention of mentions) {
        // Skip already processed mentions
        if (messageStore.processed.has(mention.id_str)) {
          console.log(`Skipping already processed mention: ${mention.id_str}`);
          continue;
        }
        
        const tweetText = mention.full_text || mention.text;
        
        console.log(`Processing mention: ${mention.id_str} - Text: ${tweetText.substring(0, 50)}${tweetText.length > 50 ? '...' : ''}`);
        
        // Determine the appropriate response based on tweet content
        const response = generateResponse(tweetText);
        
        // Tag and prioritize the message
        const appliedTag = tagMessage({id: mention.id_str, text: tweetText});
        
        try {
          // Reply to the mention using the v1.1 API
          const reply = await twitterClient.v1.post('statuses/update', {
            status: `@${mention.user.screen_name} ${response}`,
            in_reply_to_status_id: mention.id_str
          });
          
          console.log(`Replied to mention ${mention.id_str} with tweet ${reply.id_str}, tag: ${appliedTag}`);
          
          // Mark as processed
          messageStore.processed.add(mention.id_str);
        } catch (replyError) {
          console.error(`Error replying to mention ${mention.id_str}:`, replyError.message);
        }
      }
    } catch (error) {
      console.error("Error retrieving mentions:", error.message);
    }
  } catch (error) {
    console.error("Error handling mentions:", error.message);
    
    // Specific handling for rate limit errors
    if (error.code === 429 || error.rateLimit || (error.message && error.message.includes('rate limit'))) {
      console.log("Rate limit exceeded. The bot will try again after waiting.");
    }
  }
}

/**
 * Generate response based on message content
 */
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

/**
 * Tag and prioritize messages
 */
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

/**
 * Function to get all tagged messages sorted by priority
 */
function getPrioritizedMessages() {
  return Object.entries(messageStore.tagged)
    .map(([id, tag]) => ({ id, tag, priority: tags[tag].priority }))
    .sort((a, b) => a.priority - b.priority);
}

/**
 * Send a tweet using v1.1 API
 */
async function sendTweet(message = "Hello, this is an automated update!") {
  try {
    console.log(`Sending tweet: "${message}"`);
    const result = await twitterClient.v1.post('statuses/update', { status: message });
    console.log(`Tweet sent with ID: ${result.id_str}`);
    return result;
  } catch (error) {
    console.error("Error sending tweet:", error.message);
    throw error;
  }
}

// Schedule jobs to run at regular intervals
// const dmCheckJob = new CronJob("0 */5 * * * *", async () => {
//   await handleDirectMessages();
// });

// const mentionsCheckJob = new CronJob("0 */1 * * * *", async () => {
  handleMentions();
// });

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

// Sample endpoint to manually trigger mentions check
app.get('/api/check-mentions', async (req, res) => {
  try {
    await handleMentions();
    res.json({ success: true, message: "Mentions check triggered" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Endpoint to manually trigger DM check
app.get('/api/check-dms', async (req, res) => {
  try {
    await handleDirectMessages();
    res.json({ success: true, message: "DM check triggered" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Simple endpoint to send a tweet
app.post('/api/tweet', async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ success: false, error: "Message is required" });
    }
    
    const result = await sendTweet(message);
    res.json({ success: true, tweet_id: result.id_str });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Original tweet functionality as a scheduled job
const tweetJob = new CronJob("30 * * * * *", async () => {
  try {
    await sendTweet();
  } catch (e) {
    // Error already logged in sendTweet
  }
});

// Comment this out cos i don't want the original tweet functionality
// tweetJob.start();

// Start the DM and mention check jobs
// dmCheckJob.start();
// mentionsCheckJob.start();

// Start the server
app.listen(port, () => {
  console.log(`Twitter bot server listening on port ${port}`);
//   console.log("Auto-reply to DMs: Every 5 minutes");
  console.log("Auto-reply to mentions: Every 10 minutes");
});