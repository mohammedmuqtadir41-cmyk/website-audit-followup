const crypto = require("crypto");
const axios = require("axios");

// SkipCash signature fields in the required order
const SIGNATURE_FIELDS = [
  "uid",
  "keyId",
  "amount",
  "firstName",
  "lastName",
  "phone",
  "email",
  "street",
  "city",
  "state",
  "country",
  "postalCode",
  "transactionId",
  "custom1",
];

// Generate payment signature
const generateSignature = (paymentData, secretKey) => {
  if (!secretKey) {
    throw new Error("SkipCash secret key is missing");
  }

  const signatureData = SIGNATURE_FIELDS.filter((field) => {
    const value = paymentData[field];
    return value !== undefined && value !== null && value !== "";
  })
    .map((field) => {
      const formattedField = field.charAt(0).toUpperCase() + field.slice(1);

      return `${formattedField}=${paymentData[field]}`;
    })
    .join(",");

  return crypto
    .createHmac("sha256", secretKey)
    .update(signatureData, "utf8")
    .digest("base64");
};

// Create payment through SkipCash
const createSkipCashPayment = async (paymentData) => {
  const secretKey = process.env.SKIPCASH_SECRET_KEY;
  const keyId = process.env.SKIPCASH_KEY_ID;

  const baseUrl = process.env.SKIPCASH_SANDBOX_URL;

  if (!secretKey || !keyId || !baseUrl) {
    throw new Error("SkipCash configuration is incomplete");
  }

  const payload = {
    ...paymentData,
    uid: crypto.randomUUID(),
    keyId,
  };

  const signature = generateSignature(payload, secretKey);

  const response = await axios.post(`${baseUrl}/api/v1/payments`, payload, {
    headers: {
      Authorization: signature,
      "Content-Type": "application/json",
    },
    timeout: 15000,
  });

  if (
    response.data?.hasError ||
    response.data?.hasValidationError ||
    !response.data?.resultObj?.payUrl
  ) {
    throw new Error(
      response.data?.errorMessage || "SkipCash payment creation failed",
    );
  }

  return response.data.resultObj;
};

module.exports = {
  generateSignature,
  createSkipCashPayment,
};
