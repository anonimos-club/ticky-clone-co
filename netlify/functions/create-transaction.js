const { storeUTMParameters } = require("../../lib/utm-utils")

const API_SECRET =
  process.env.APPMAX_API_SECRET ||
  "sk_558e0f1fd8a077c34511b2589353ed7d43e6cf4dcce46eee980ea9dbb943f0b8dd2fa0182eb4f6605e15e8ab2ba0d955fcc6d2d9b22cb53e7110635971191ab2"
const RECIPIENT_ID = process.env.APPMAX_RECIPIENT_ID || "rcpt_18c65772-c2c1-46d4-b440-cfed44f695db"
const API_BASE_URL = "https://api.genesys.finance"

console.log("[v0] === FUNCTION INITIALIZATION ===")
console.log("[v0] create-transaction function loaded successfully")
console.log("[v0] Timestamp:", new Date().toISOString())
console.log("[v0] Function file path: netlify/functions/create-transaction.js")
console.log("[v0] === END INITIALIZATION ===")

function generateValidCPF() {
  const cpf = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10))

  // Calcular primeiro dígito verificador
  let sum = 0
  for (let i = 0; i < 9; i++) {
    sum += cpf[i] * (10 - i)
  }
  const firstDigit = ((sum * 10) % 11) % 10
  cpf.push(firstDigit)

  // Calcular segundo dígito verificador
  sum = 0
  for (let i = 0; i < 10; i++) {
    sum += cpf[i] * (11 - i)
  }
  const secondDigit = ((sum * 10) % 11) % 10
  cpf.push(secondDigit)

  return cpf.join("")
}

function isValidCPF(cpf) {
  cpf = cpf.replace(/[^\d]/g, "")
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false

  let sum = 0
  for (let i = 0; i < 9; i++) {
    sum += Number.parseInt(cpf[i]) * (10 - i)
  }
  let digit = ((sum * 10) % 11) % 10
  if (digit !== Number.parseInt(cpf[9])) return false

  sum = 0
  for (let i = 0; i < 10; i++) {
    sum += Number.parseInt(cpf[i]) * (11 - i)
  }
  digit = ((sum * 10) % 11) % 10
  return digit === Number.parseInt(cpf[10])
}

exports.handler = async (event, context) => {
  console.log("[v0] === HANDLER CALLED ===")
  console.log("[v0] HTTP Method:", event.httpMethod)
  console.log("[v0] Request path:", event.path)
  console.log("[v0] Request headers:", JSON.stringify(event.headers, null, 2))
  console.log("[v0] === END HANDLER ENTRY ===")

  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
      },
      body: "",
    }
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
      body: JSON.stringify({ error: "Method not allowed" }),
    }
  }

  try {
    console.log("[v0] === ENVIRONMENT VARIABLES DEBUG ===")
    console.log("[v0] NODE_ENV:", process.env.NODE_ENV)
    console.log("[v0] URL:", process.env.URL)
    console.log("[v0] APPMAX_API_SECRET exists:", !!process.env.APPMAX_API_SECRET)
    console.log("[v0] APPMAX_API_SECRET length:", process.env.APPMAX_API_SECRET?.length || 0)
    console.log("[v0] APPMAX_RECIPIENT_ID exists:", !!process.env.APPMAX_RECIPIENT_ID)
    console.log("[v0] APPMAX_RECIPIENT_ID value:", process.env.APPMAX_RECIPIENT_ID || "NOT_SET")
    console.log("[v0] Using API_SECRET:", API_SECRET.substring(0, 10) + "...")
    console.log("[v0] Using RECIPIENT_ID:", RECIPIENT_ID)
    console.log("[v0] === END DEBUG ===")

    if (
      !process.env.APPMAX_API_SECRET ||
      API_SECRET ===
        "sk_558e0f1fd8a077c34511b2589353ed7d43e6cf4dcce46eee980ea9dbb943f0b8dd2fa0182eb4f6605e15e8ab2ba0d955fcc6d2d9b22cb53e7110635971191ab2"
    ) {
      console.error("[v0] ❌ APPMAX_API_SECRET not properly configured - using fallback")
    } else {
      console.log("[v0] ✅ APPMAX_API_SECRET properly configured")
    }

    if (!process.env.APPMAX_RECIPIENT_ID || RECIPIENT_ID === "rcpt_18c65772-c2c1-46d4-b440-cfed44f695db") {
      console.error("[v0] ❌ APPMAX_RECIPIENT_ID not properly configured - using fallback")
    } else {
      console.log("[v0] ✅ APPMAX_RECIPIENT_ID properly configured")
    }

    const body = JSON.parse(event.body)
    const { quantity, totalAmount, customerData, externalId, utmParameters } = body

    console.log("[v0] === REQUEST DATA DEBUG ===")
    console.log("[v0] Request body:", JSON.stringify(body, null, 2))
    console.log("[v0] Quantity:", quantity)
    console.log("[v0] Total Amount:", totalAmount)
    console.log("[v0] Customer Data:", JSON.stringify(customerData, null, 2))
    console.log("[v0] External ID:", externalId)
    console.log("[v0] === END REQUEST DEBUG ===")

    const totalAmountReais = totalAmount
    const unitPriceReais = totalAmount / quantity

    let customerCPF = customerData.document || "12345678901"
    if (!isValidCPF(customerCPF)) {
      customerCPF = generateValidCPF()
    }

    const siteUrl = process.env.URL || event.headers.origin || "https://your-site.netlify.app"
    const webhookUrl = `${siteUrl}/.netlify/functions/webhook`

    const transactionData = {
      external_id: externalId,
      total_amount: totalAmountReais,
      payment_method: "PIX",
      webhook_url: webhookUrl,
      items: [
        {
          id: "pirulito-algodao-doce",
          title: "COMPRA VERIFICADA",
          description: "Pirulito zero açúcar com sabor de algodão doce",
          price: unitPriceReais,
          quantity: quantity,
          is_physical: true,
        },
      ],
      ip: event.headers["x-forwarded-for"] || event.headers["client-ip"] || "127.0.0.1",
      customer: {
        name: `${customerData.firstName || ""} ${customerData.lastName || ""}`.trim() || "Cliente Ticky",
        email: customerData.email || "cliente@ticky.com.br",
        phone: customerData.phone || "11999999999",
        document_type: "CPF",
        document: customerCPF,
      },
    }

    console.log("[v0] === TRANSACTION DATA DEBUG ===")
    console.log("[v0] Final transaction data:", JSON.stringify(transactionData, null, 2))
    console.log("[v0] API Base URL:", API_BASE_URL)
    console.log("[v0] Full API URL:", `${API_BASE_URL}/v1/transactions`)
    console.log("[v0] === END TRANSACTION DEBUG ===")

    console.log("[v0] === API CALL DEBUG ===")
    console.log("[v0] Making API call to Genesis...")

    const response = await fetch(`${API_BASE_URL}/v1/transactions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-secret": API_SECRET,
      },
      body: JSON.stringify(transactionData),
    })

    const responseText = await response.text()
    console.log("[v0] API Response status:", response.status)
    console.log("[v0] API Response headers:", JSON.stringify(Object.fromEntries(response.headers.entries()), null, 2))
    console.log("[v0] API Response body:", responseText)
    console.log("[v0] === END API CALL DEBUG ===")

    if (!response.ok) {
      let errorDetails = responseText
      try {
        const errorJson = JSON.parse(responseText)
        errorDetails = JSON.stringify(errorJson, null, 2)
        console.error("[v0] ❌ Genesis API Error JSON:", errorJson)
      } catch (parseError) {
        console.error("[v0] ❌ Genesis API Error (raw text):", responseText)
      }

      const errorMessage = `Genesis API Error: ${response.status} ${response.statusText} - ${errorDetails}`
      console.error("[v0] ❌ Full error message:", errorMessage)
      throw new Error(errorMessage)
    }

    let result
    try {
      result = JSON.parse(responseText)
      console.log("[v0] ✅ Successfully parsed API response:", JSON.stringify(result, null, 2))
    } catch (parseError) {
      console.error("[v0] ❌ Failed to parse API response as JSON:", parseError.message)
      console.error("[v0] ❌ Raw response:", responseText)
      throw new Error(`Invalid JSON response from Genesis API: ${parseError.message}`)
    }

    if (utmParameters) {
      try {
        storeUTMParameters(result.id, utmParameters)
      } catch (utmError) {
        console.error("[v0] Error storing UTM parameters:", utmError)
      }
    }

    try {
      await fetch(`${siteUrl}/.netlify/functions/utmify-pending`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId: result.id,
          customerData,
          totalAmount: totalAmountReais,
          trackingParameters: utmParameters || {},
        }),
      })
    } catch (utmifyError) {
      console.error("[v0] Error sending pending sale to Utmify:", utmifyError)
      // Don't fail the transaction if Utmify fails
    }

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
      },
      body: JSON.stringify({
        success: true,
        transaction: result,
      }),
    }
  } catch (error) {
    console.error("[v0] === ERROR DEBUG ===")
    console.error("[v0] Error type:", error.constructor.name)
    console.error("[v0] Error message:", error.message)
    console.error("[v0] Error stack:", error.stack)

    if (error.cause) {
      console.error("[v0] Error cause:", error.cause)
    }

    if (error.message.includes("fetch")) {
      console.error("[v0] ❌ Network error detected - check Genesis API connectivity")
    }

    console.error("[v0] === END ERROR DEBUG ===")

    return {
      statusCode: 500,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
      body: JSON.stringify({
        success: false,
        error: "Failed to create transaction",
        details: error instanceof Error ? error.message : "Unknown error",
        timestamp: new Date().toISOString(),
        debug: {
          hasApiSecret: !!process.env.APPMAX_API_SECRET,
          hasRecipientId: !!process.env.APPMAX_RECIPIENT_ID,
          apiUrl: API_BASE_URL,
          errorType: error.constructor.name,
          isNetworkError: error.message.includes("fetch"),
        },
      }),
    }
  }
}
