// This file combines your server setup with the new function to send WhatsApp and Messenger messages,
// and the logic to normalize and publish incoming messages to Pub/Sub.
const express = require('express');
const app = express();
const PORT = process.env.PORT || 8004;

const { PubSub } = require('@google-cloud/pubsub');
const pubSubClient = new PubSub();
const topicName = 'message.incoming';

// WhatsApp Configuration
const WA_PHONE_NUMBER_ID = process.env.WA_PHONE_NUMBER_ID || '754314587769091';
const WA_ACCESS_TOKEN = process.env.WA_ACCESS_TOKEN || 'EAAVmiyXiwYABPbpZAaeHikOJqNfvFn9tBpVPeXhnKI8FYxRpMRBT5Mq6IcIG23KpUB7isoZAkzadYTHFjDENdwyezWs0S1ZBBa6dKlNQCS94qQkm1tYr6sZAkAPY9Dd9yhxFqK4eRF5gB4syq0J3jFd2ayJG81728wESFoMLFeDLpbMZAo0kDBZBKZC8gCqcgcUpvtzJl68zcAwKX9AsbZBnQZBO7Pj5kHZAnNWWeJujYILEgZD';

// Messenger Configuration
const MESSENGER_ACCESS_TOKEN = process.env.MESSENGER_ACCESS_TOKEN || 'EAAVmiyXiwYABPQvUwxQO44rpMPxwJLi0kAqWMayr8dgQqoCjdEBCYaYvhQJlG12v2oMjPe7BnGGbggqYdTZCYBtZAEtlFit8fsYbIxGN28FQhE6q8FIMzA49QfTbPcCl5qx8tIl8xdfaZARWJ46twQYFZAW1kHayNDhYS9kpIw8DvFi3scAs3LVowfKz4bUghu5tKwZDZD';

// Webhook verification tokens
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || 'mysecret-selso-token';
const MESSENGER_VERIFY_TOKEN = process.env.MESSENGER_VERIFY_TOKEN || 'mysecret-selso-token-messenger';

/**
 * Sends a pre-defined 'hello_world' template message to a specific phone number via WhatsApp.
 * @param {string} recipientPhoneNumber The phone number of the user to send the message to (e.g., '8801988005005').
 */
async function sendWhatsAppHelloWorldMessage(recipientPhoneNumber) {
  // Construct the API endpoint URL using your Phone Number ID.
  const apiUrl = `https://graph.facebook.com/v22.0/${WA_PHONE_NUMBER_ID}/messages`;

  // The message payload, which is the '-d' part of your curl command.
  // This JSON object tells the WhatsApp API what kind of message to send.
  const messagePayload = {
    messaging_product: 'whatsapp',
    to: recipientPhoneNumber,
    type: 'template',
    template: {
      name: 'hello_world', // This is the name of the template you're using.
      language: {
        code: 'en_US' // The language of the template.
      }
    }
  };

  try {
    // We use the built-in 'fetch' function to make the HTTP POST request.
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        // The 'Authorization' header is where you provide your access token.
        'Authorization': `Bearer ${WA_ACCESS_TOKEN}`,
        // This header specifies that we are sending JSON data.
        'Content-Type': 'application/json'
      },
      // We convert the JavaScript object into a JSON string for the request body.
      body: JSON.stringify(messagePayload)
    });

    // We check if the response was successful.
    if (!response.ok) {
      const errorData = await response.json();
      console.error('WhatsApp API Error:', errorData);
      // You can add logic here to handle the error, like logging it or retrying.
      throw new Error(`WhatsApp API request failed with status ${response.status}`);
    }

    const responseData = await response.json();
    console.log('WhatsApp message sent successfully:', responseData);
    return responseData;

  } catch (error) {
    console.error('Failed to send WhatsApp message:', error);
    // Add logic to handle network errors or other exceptions.
    // For example, you might want to log this to an error tracking service.
    throw error;
  }
}

/**
 * Sends a simple text message via Facebook Messenger.
 * @param {string} recipientId The Facebook user ID to send the message to.
 * @param {string} messageText The text message to send.
 */
async function sendMessengerMessage(recipientId, messageText) {
  // Construct the API endpoint URL for Messenger.
  const apiUrl = `https://graph.facebook.com/v22.0/me/messages`;

  // The message payload for Messenger.
  const messagePayload = {
    recipient: {
      id: recipientId
    },
    message: {
      text: messageText
    }
  };

  try {
    // We use the built-in 'fetch' function to make the HTTP POST request.
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        // The 'Authorization' header is where you provide your access token.
        'Authorization': `Bearer ${MESSENGER_ACCESS_TOKEN}`,
        // This header specifies that we are sending JSON data.
        'Content-Type': 'application/json'
      },
      // We convert the JavaScript object into a JSON string for the request body.
      body: JSON.stringify(messagePayload)
    });

    // We check if the response was successful.
    if (!response.ok) {
      const errorData = await response.json();
      console.error('Messenger API Error:', errorData);
      // You can add logic here to handle the error, like logging it or retrying.
      throw new Error(`Messenger API request failed with status ${response.status}`);
    }

    const responseData = await response.json();
    console.log('Messenger message sent successfully:', responseData);
    return responseData;

  } catch (error) {
    console.error('Failed to send Messenger message:', error);
    // Add logic to handle network errors or other exceptions.
    // For example, you might want to log this to an error tracking service.
    throw error;
  }
}

app.use(express.json());

// This is the webhook endpoint for WhatsApp messages.
app.post('/webhook', async (req, res) => {
  console.log('Received a message from WhatsApp:', JSON.stringify(req.body, null, 2));

  // The code to process and normalize the incoming message.
  try {
    const whatsAppMessage = req.body;

    // We'll add some defensive checks to make sure the message has the data we expect.
    // This prevents errors if the incoming message has a different structure (e.g., a status update).
    if (whatsAppMessage && whatsAppMessage.entry && whatsAppMessage.entry[0] &&
      whatsAppMessage.entry[0].changes && whatsAppMessage.entry[0].changes[0] &&
      whatsAppMessage.entry[0].changes[0].value && whatsAppMessage.entry[0].changes[0].value.messages &&
      whatsAppMessage.entry[0].changes[0].value.messages[0]) {
        
      // Step 1: Normalize the message
      const incomingMessage = whatsAppMessage.entry[0].changes[0].value.messages[0];
      const normalizedMessage = {
        platform: 'whatsapp',
        senderId: incomingMessage.from,
        text: incomingMessage.text.body,
        timestamp: new Date().toISOString(),
        // Add other relevant data like image URLs, message type, etc., here.
        // For now, we'll keep it simple.
      };

      // Step 2: Publish to Pub/Sub
      const dataBuffer = Buffer.from(JSON.stringify(normalizedMessage));
      const messageId = await pubSubClient.topic(topicName).publish(dataBuffer);
      console.log(`WhatsApp message ${messageId} published to topic ${topicName}.`);

      // Here's where you'll call the new function to send a message back.
      // We'll use the sender's ID from the incoming message for the reply.
      await sendWhatsAppHelloWorldMessage(normalizedMessage.senderId);

      // Respond with a success status to WhatsApp.
      res.sendStatus(200);
    } else {
      // If the incoming message is not a valid message from a user, we just log it and send a 200.
      console.log('Received a non-message webhook payload from WhatsApp.');
      res.sendStatus(200);
    }

  } catch (error) {
    console.error(`Received error while processing WhatsApp message: ${error.message}`);
    // Respond with a 500 status to WhatsApp, indicating an error on our end.
    res.status(500).send(error.message);
  }
});

// This is the webhook endpoint for Messenger messages.
app.post('/webhook/messenger', async (req, res) => {
  console.log('Received a message from Messenger:', JSON.stringify(req.body, null, 2));

  // The code to process and normalize the incoming message.
  try {
    const messengerMessage = req.body;

    // Check if this is a valid Messenger message
    if (messengerMessage && messengerMessage.entry && messengerMessage.entry[0] &&
      messengerMessage.entry[0].messaging && messengerMessage.entry[0].messaging[0] &&
      messengerMessage.entry[0].messaging[0].message && messengerMessage.entry[0].messaging[0].message.text) {
        
      // Step 1: Normalize the message
      const incomingMessage = messengerMessage.entry[0].messaging[0];
      const normalizedMessage = {
        platform: 'messenger',
        senderId: incomingMessage.sender.id,
        text: incomingMessage.message.text,
        timestamp: new Date().toISOString(),
        // Add other relevant data like image URLs, message type, etc., here.
        // For now, we'll keep it simple.
      };

      // Step 2: Publish to Pub/Sub
      const dataBuffer = Buffer.from(JSON.stringify(normalizedMessage));
      const messageId = await pubSubClient.topic(topicName).publish(dataBuffer);
      console.log(`Messenger message ${messageId} published to topic ${topicName}.`);

      // Send a response back to the user
      await sendMessengerMessage(normalizedMessage.senderId, "Hello! Thanks for your message. We're here to help!");

      // Respond with a success status to Messenger.
      res.sendStatus(200);
    } else {
      // If the incoming message is not a valid message from a user, we just log it and send a 200.
      console.log('Received a non-message webhook payload from Messenger.');
      res.sendStatus(200);
    }

  } catch (error) {
    console.error(`Received error while processing Messenger message: ${error.message}`);
    // Respond with a 500 status to Messenger, indicating an error on our end.
    res.status(500).send(error.message);
  }
});

// This is a verification endpoint for WhatsApp to confirm your webhook URL.
app.get('/webhook', (req, res) => {
  // Parse the query parameters.
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  // Check the mode and token to see if they are a valid verification request.
  if (mode && token) {
    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
      console.log('WhatsApp webhook verified successfully!');
      res.status(200).send(challenge);
    } else {
      // Respond with '403 Forbidden' if tokens do not match.
      res.sendStatus(403);
    }
  } else {
    // If hub.mode or hub.verify_token is missing, it's not a verification request.
    console.log('Received a WhatsApp webhook verification request, but not a valid one.');
    res.send('WhatsApp webhook is live!');
  }
});

// This is a verification endpoint for Messenger to confirm your webhook URL.
app.get('/webhook/messenger', (req, res) => {
  // Parse the query parameters.
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  // Check the mode and token to see if they are a valid verification request.
  if (mode && token) {
    if (mode === 'subscribe' && token === MESSENGER_VERIFY_TOKEN) {
      console.log('Messenger webhook verified successfully!');
      res.status(200).send(challenge);
    } else {
      // Respond with '403 Forbidden' if tokens do not match.
      res.sendStatus(403);
    }
  } else {
    // If hub.mode or hub.verify_token is missing, it's not a verification request.
    console.log('Received a Messenger webhook verification request, but not a valid one.');
    res.send('Messenger webhook is live!');
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
