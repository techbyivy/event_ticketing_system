import axios from "axios";

const BASE_URL = "https://sandbox.safaricom.co.ke";

// Step 1: Swap our key and secret for a temporary access token
const getAccessToken = async () => {
  const credentials = Buffer.from(
    `${process.env.DARAJA_CONSUMER_KEY}:${process.env.DARAJA_CONSUMER_SECRET}`
  ).toString("base64");

  const { data } = await axios.get(
    `${BASE_URL}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${credentials}` }, timeout: 15000 }
  );
  return data.access_token;
};

// Build the timestamp in Kenyan time (UTC+3) as YYYYMMDDHHmmss
const makeTimestamp = () =>
  new Date(Date.now() + 3 * 60 * 60 * 1000)
    .toISOString()
    .replace(/\D/g, "")
    .slice(0, 14);

// step 2: ask Safaricom to send the PIN prompt
export const stkPush = async ({ phone, amount, bookingId }) => {
  const token = await getAccessToken();
  const timestamp = makeTimestamp();
  const password = Buffer.from(
    `${process.env.DARAJA_SHORTCODE}${process.env.DARAJA_PASSKEY}${timestamp}`
  ).toString("base64");

  const { data } = await axios.post(
    `${BASE_URL}/mpesa/stkpush/v1/processrequest`,
    {
      BusinessShortCode: process.env.DARAJA_SHORTCODE,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: amount,
      PartyA: phone,
      PartyB: process.env.DARAJA_SHORTCODE,
      PhoneNumber: phone,
      CallBackURL: process.env.CALLBACK_URL,
      AccountReference: `TICKET${bookingId}`,
      TransactionDesc: "Event ticket",
    },
    { headers: { Authorization: `Bearer ${token}` }, timeout: 15000 }
  );

  return data;
};