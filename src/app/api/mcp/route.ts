import { NextResponse } from "next/server";
import {
  authenticateMcpBearer,
  executeMangoTool,
  MANGO_MCP_TOOLS,
} from "@/lib/mcp/mangoMcpService";
import { getPublicOrigin } from "@/lib/mcp/oauthCrypto";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  return NextResponse.json(
    {
      name: "mango-people-mcp",
      version: "1.0.0",
      transport: "streamable-http",
      authentication: "Bearer mango_mcp_<token>",
      tools: MANGO_MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
    },
    { headers: CORS_HEADERS }
  );
}

export async function POST(request: Request) {
  const ctx = await authenticateMcpBearer(request);
  if (!ctx) {
    const origin = getPublicOrigin(request);
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: {
          code: -32001,
          message:
            "Unauthorized. Provide Authorization: Bearer mango_mcp_<token> or connect via OAuth.",
        },
      },
      {
        status: 401,
        headers: {
          ...CORS_HEADERS,
          "WWW-Authenticate": `Bearer realm="Mango People MCP", resource_metadata="${origin}/.well-known/oauth-protected-resource"`,
        },
      }
    );
  }

  let payload: {
    jsonrpc?: string;
    id?: string | number | null;
    method?: string;
    params?: Record<string, unknown>;
  };

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const reqId = payload.id ?? null;
  const method = payload.method ?? "";

  if (method === "initialize") {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: reqId,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "mango-people-mcp", version: "1.0.0" },
        },
      },
      { headers: CORS_HEADERS }
    );
  }

  if (method === "notifications/initialized" || method === "ping") {
    return NextResponse.json(
      { jsonrpc: "2.0", id: reqId, result: {} },
      { headers: CORS_HEADERS }
    );
  }

  if (method === "tools/list") {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: reqId,
        result: { tools: MANGO_MCP_TOOLS },
      },
      { headers: CORS_HEADERS }
    );
  }

  if (method === "tools/call") {
    const params = payload.params ?? {};
    const toolName = typeof params.name === "string" ? params.name : "";
    const toolArgs = params.arguments ?? {};

    const result = await executeMangoTool(ctx, toolName, toolArgs);
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: reqId,
        result: {
          isError: !result.ok,
          content: [{ type: "text", text: result.text }],
        },
      },
      { headers: CORS_HEADERS }
    );
  }

  return NextResponse.json(
    {
      jsonrpc: "2.0",
      id: reqId,
      error: { code: -32601, message: `Method not found: ${method}` },
    },
    { status: 404, headers: CORS_HEADERS }
  );
}
