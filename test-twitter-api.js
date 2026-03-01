/**
 * Twitter Bot Test Script
 * 
 * This script helps you test your Twitter API access
 * for DMs and mentions without using the full bot implementation.
 * 
 * Run with: node test-twitter-api.js
 */

require("dotenv").config({ path: __dirname + "/.env" });
const { twitterClient } = require("./twitterClientv2.js");

/**
 * Tests authentication and gets current user info
 */
async function testAuth() {
  try {
    console.log("Testing Twitter API authentication...");
    const me = await twitterClient.v2.me();
    console.log("✅ Authentication successful");
    console.log(`Authenticated as: ${me.data.username} (${me.data.id})`);
    return me.data;
  } catch (error) {
    console.error("❌ Authentication failed:", error.message);
    return null;
  }
}

/**
 * Tests ability to post tweets
 */
async function testTweet() {
  try {
    console.log("\nTesting tweet functionality...");
    const timestamp = new Date().toISOString();
    const result = await twitterClient.v2.tweet(`Test tweet at ${timestamp}`);
    console.log("✅ Tweet successful");
    console.log(`Tweet ID: ${result.data.id}`);
    return result.data.id;
  } catch (error) {
    console.error("❌ Tweet failed:", error.message);
    return null;
  }
}

/**
 * Tests ability to get mentions
 */
async function testMentions() {
  try {
    console.log("\nTesting mentions functionality...");
    
    // Try different possible methods for getting mentions
    let mentions;
    try {
      mentions = await twitterClient.v2.mentionTimeline({
        max_results: 5,
        "tweet.fields": ["created_at", "text"]
      });
    } catch (e1) {
      try {
        mentions = await twitterClient.v2.userMentionTimeline({
          max_results: 5,
          "tweet.fields": ["created_at", "text"]
        });
      } catch (e2) {
        throw new Error("Could not find a working method to retrieve mentions");
      }
    }
    
    console.log("✅ Mentions retrieval successful");
    
    if (mentions.data && mentions.data.length > 0) {
      console.log(`Found ${mentions.data.length} mentions`);
      mentions.data.forEach((mention, index) => {
        console.log(`${index + 1}. ID: ${mention.id}`);
        console.log(`   Text: ${mention.text.substring(0, 50)}${mention.text.length > 50 ? '...' : ''}`);
        console.log(`   Created: ${mention.created_at || 'unknown'}`);
      });
    } else {
      console.log("No mentions found");
    }
    
    return mentions;
  } catch (error) {
    console.error("❌ Mentions retrieval failed:", error.message);
    return null;
  }
}

/**
 * Tests direct message functionality using the official Twitter API v2 DM endpoints
 */
async function testDirectMessages() {
  try {
    console.log("\nTesting direct message functionality...");
    
    // Print all method names on the v2 client to help with debugging
    console.log("Available methods on v2 client:");
    const v2Methods = Object.getOwnPropertyNames(Object.getPrototypeOf(twitterClient.v2))
      .filter(name => typeof twitterClient.v2[name] === 'function' && !name.startsWith('_'));
    
    const dmMethods = v2Methods.filter(method => 
      method.toLowerCase().includes('dm') || 
      method.toLowerCase().includes('direct') ||
      method.toLowerCase().includes('message')
    );
    
    console.log("DM-related methods:", dmMethods);
    
    // First try the official endpoints based on the Twitter API v2 documentation
    console.log("\nTesting official X API v2 DM endpoints:");
    
    // 1. GET /2/dm_events - Retrieves DM events for the authenticated user
    console.log("Testing GET /2/dm_events endpoint...");
    let dmEventsResult = null;
    
    try {
      // Try potential method names for the GET /2/dm_events endpoint
      const potentialMethods = [
        'getDmEvents', 
        'listDmEvents', 
        'getDMEvents', 
        'listDMEvents'
      ];
      
      for (const method of potentialMethods) {
        if (dmMethods.includes(method)) {
          console.log(`Trying official endpoint with method: ${method}...`);
          dmEventsResult = await twitterClient.v2[method]({
            event_types: "MessageCreate",
            max_results: 10
          });
          
          if (dmEventsResult) {
            console.log(`✅ GET /2/dm_events successful using method: ${method}`);
            console.log("Found DM events:", dmEventsResult.data ? dmEventsResult.data.length : 0);
            break;
          }
        }
      }
      
      if (!dmEventsResult) {
        console.log("❌ Could not find a matching method for GET /2/dm_events");
      }
    } catch (e) {
      console.log("❌ GET /2/dm_events failed:", e.message);
    }
    
    // 2. Try to get DM conversations with a specific user (if available)
    console.log("\nTesting GET /2/dm_conversations/with/:participant_id/dm_events endpoint...");
    let conversationsResult = null;
    
    try {
      // This requires a participant_id, but for testing we can try with a dummy ID
      // In real usage, you would use an actual user ID
      const dummyUserId = "12345"; // This won't work but helps us see if the method exists
      
      const potentialMethods = [
        'getDmConversationWith', 
        'getDmConversationEvents', 
        'getDirectMessageConversationWith'
      ];
      
      for (const method of potentialMethods) {
        if (dmMethods.includes(method)) {
          console.log(`Trying conversation endpoint with method: ${method}...`);
          try {
            // This will likely fail, but it helps us see if the method exists
            await twitterClient.v2[method](dummyUserId);
            console.log(`✅ Method ${method} exists but requires a valid participant_id`);
          } catch (e) {
            if (e.message.includes("participant_id") || e.message.includes("user")) {
              console.log(`✅ Method ${method} exists but requires a valid participant_id`);
            } else {
              console.log(`❌ Method ${method} failed:`, e.message);
            }
          }
        }
      }
    } catch (e) {
      console.log("❌ DM conversation endpoint test failed:", e.message);
    }
    
    // 3. Test sending a DM (if we want to test this functionality)
    console.log("\nTesting DM sending functionality...");
    let sendDmResult = null;
    
    try {
      const potentialSendMethods = [
        'sendDmToParticipant',
        'createDirectMessage',
        'sendDirectMessage'
      ];
      
      for (const method of potentialSendMethods) {
        if (dmMethods.includes(method)) {
          console.log(`Found DM sending method: ${method}`);
          // We won't actually send a DM during testing, but note the available method
        }
      }
    } catch (e) {
      console.log("❌ DM sending test failed:", e.message);
    }
    
    // 4. Fallback to generic method testing if official endpoints aren't available
    if (!dmEventsResult) {
      console.log("\nFalling back to testing any available DM methods...");
      
      // Try different possible methods for getting DMs
      let dmEvents;
      let usedMethod = '';
      
      // Try each potential method
      for (const method of dmMethods) {
        try {
          console.log(`Trying method: ${method}...`);
          // Only try methods that seem like they would get DMs
          if (method.startsWith('get') || method.startsWith('list') || method.includes('inbox')) {
            try {
              dmEvents = await twitterClient.v2[method]();
              usedMethod = method;
              break;
            } catch (methodError) {
              console.log(`Method ${method} failed:`, methodError.message);
            }
          }
        } catch (e) {
          console.log(`Error testing method ${method}:`, e.message);
        }
      }
      
      if (dmEvents) {
        console.log(`✅ DM retrieval successful using method: ${usedMethod}`);
        console.log("DM response structure:", JSON.stringify(Object.keys(dmEvents), null, 2));
        if (dmEvents.data) {
          console.log(`Found ${dmEvents.data.length} DM items`);
        }
      } else {
        console.log("❌ Could not retrieve DMs with any available method");
        console.log("This could be due to insufficient permissions or API limitations.");
      }
    }
    
    return {
      officialEndpointWorked: !!dmEventsResult,
      availableMethods: dmMethods
    };
  } catch (error) {
    console.error("❌ DM functionality test failed:", error.message);
    return null;
  }
}

/**
 * Main function to run all tests
 */
async function runTests() {
  console.log("TWITTER API TEST SCRIPT");
  console.log("======================");
  
  const user = await testAuth();
  if (!user) {
    console.log("Cannot continue tests without authentication");
    return;
  }
  
  await testTweet();
  await testMentions();
  await testDirectMessages();
  
  console.log("\n======================");
  console.log("Tests completed");
}

// Run all tests
runTests().catch(error => {
  console.error("Test script failed:", error);
});