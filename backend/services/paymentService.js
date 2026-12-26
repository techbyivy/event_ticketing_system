import axios from "axios";

const BASE_URL = "https://sandbox.safaricom.co.ke";

// turn 07..., 01... or +254... into 254...
const formatPhone = (phone) =>
  String(phone).replace(/\D/g, "").replace(/^0/, "254");

// swap our key and secret for a temporary access token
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

// Kenyan time (UTC+3) as YYYYMMDDHHmmss
const makeTimestamp = () =>
  new Date(Date.now() + 3 * 60 * 60 * 1000)
    .toISOString()
    .replace(/\D/g, "")
    .slice(0, 14);

// shared by the push and the query
const makePassword = (timestamp) =>
  Buffer.from(
    `${process.env.DARAJA_SHORTCODE}${process.env.DARAJA_PASSKEY}${timestamp}`
  ).toString("base64");

const darajaPost = async (path, body) => {
  const token = await getAccessToken();
  const { data } = await axios.post(`${BASE_URL}${path}`, body, {
    headers: { Authorization: `Bearer ${token}` },
    timeout: 15000,
  });
  return data;
};

// ask Safaricom to send the PIN prompt
export const stkPush = async ({ phone, amount, bookingId }) => {
  const timestamp = makeTimestamp();
  const phoneNumber = formatPhone(phone);

  return darajaPost("/mpesa/stkpush/v1/processrequest", {
    BusinessShortCode: process.env.DARAJA_SHORTCODE,
    Password: makePassword(timestamp),
    Timestamp: timestamp,
    TransactionType: "CustomerPayBillOnline",
    Amount: Math.ceil(Number(amount)),
    PartyA: phoneNumber,
    PartyB: process.env.DARAJA_SHORTCODE,
    PhoneNumber: phoneNumber,
    CallBackURL: process.env.CALLBACK_URL,
    AccountReference: `TICKET${bookingId}`,
    TransactionDesc: "Event ticket",
  });
};

// ask Safaricom what happened to a payment
export const stkQuery = async (checkoutRequestId) => {
  const timestamp = makeTimestamp();

  return darajaPost("/mpesa/stkpushquery/v1/query", {
    BusinessShortCode: process.env.DARAJA_SHORTCODE,
    Password: makePassword(timestamp),
    Timestamp: timestamp,
    CheckoutRequestID: checkoutRequestId,
  });
};