const { getDb } = require("../db/connection");

/**
 * Send push notification to devices registered for a restaurant or role
 */
async function sendPushToRestaurant(restaurantId, { title, body, data = {}, role = null }) {
  try {
    const db = getDb();
    let query = "SELECT token FROM push_tokens WHERE restaurant_id = ?";
    let params = [restaurantId];

    if (role) {
      query += " AND role = ?";
      params.push(role);
    }

    const { results } = await db.prepare(query).bind(...params).all();
    if (!results || results.length === 0) return { sent: 0 };

    const tokens = results.map((r) => r.token).filter((t) => typeof t === "string" && t.startsWith("ExponentPushToken"));
    if (tokens.length === 0) return { sent: 0 };

    const messages = tokens.map((to) => ({
      to,
      sound: "default",
      title,
      body,
      data
    }));

    // Send in chunks of 100 to Expo Push API
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify(messages)
    });

    const resJson = await response.json();
    return { sent: tokens.length, result: resJson };
  } catch (err) {
    console.error("[Push Notification Error]", err.message);
    return { sent: 0, error: err.message };
  }
}

module.exports = {
  sendPushToRestaurant
};
