const axios = require("axios");

const sendWhatsAppMessage = async (phone, message) => {
  try {
    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const apiVersion = process.env.WHATSAPP_API_VERSION;

    if (!accessToken || !phoneNumberId || !apiVersion) {
      throw new Error("WhatsApp API configuration is incomplete");
    }

    const recipient = String(phone).replace(/\D/g, "");

    if (!recipient) {
      throw new Error("Invalid WhatsApp recipient number");
    }

    const response = await axios.post(
      `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
      {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "template",
        template: {
          name: "hello_world",
          language: {
            code: "en_US",
          },
        },
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        timeout: 15000,
      },
    );

    return {
      success: true,
      messageId: response.data.messages?.[0]?.id,
      response: response.data,
    };
  } catch (error) {
    const failure = new Error("WhatsApp request failed");
    failure.code = ["ECONNABORTED", "ETIMEDOUT"].includes(error.code) ? "ETIMEDOUT" : error.code;
    failure.providerCode = error.response?.data?.error?.code;
    throw failure;
  }
};

module.exports = { sendWhatsAppMessage };
