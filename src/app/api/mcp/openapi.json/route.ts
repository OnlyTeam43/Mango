import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;

  return NextResponse.json({
    openapi: "3.1.0",
    info: {
      title: "Mango People Cross-Platform API",
      version: "1.0.0",
      description:
        "Save research notes, Markdown tables, images, CRM leads, and calendar events directly into Mango People from ChatGPT, Claude, Antigravity, n8n, and Slack.",
    },
    servers: [{ url: origin }],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          description: "Personal token generated inside Mango Workspace (mango_mcp_...)",
        },
      },
    },
    security: [{ BearerAuth: [] }],
    paths: {
      "/api/ingest": {
        post: {
          operationId: "runMangoAction",
          summary: "Execute a Mango People workspace action",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["tool", "arguments"],
                  properties: {
                    tool: {
                      type: "string",
                      enum: [
                        "mango_save_research_note",
                        "mango_list_notes",
                        "mango_create_lead",
                        "mango_list_leads",
                        "mango_save_file_or_image",
                        "mango_add_plan_or_event",
                        "mango_log_outreach",
                        "mango_enrich_and_import_lead",
                      ],
                    },
                    arguments: {
                      type: "object",
                      additionalProperties: true,
                    },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Action executed cleanly",
            },
          },
        },
      },
    },
  });
}
