export type OdooConnectionSettings = {
  baseUrl: string;
  database: string;
  username: string;
  apiKey: string;
};

export type OdooProjectReference = {
  externalId: string;
  name: string;
};

export interface OdooIntegration {
  findProject(externalId: string): Promise<OdooProjectReference | null>;
  upsertProject(project: OdooProjectReference): Promise<void>;
}

export function getOdooConnectionSettings(): OdooConnectionSettings {
  const baseUrl = process.env.ODOO_BASE_URL;
  const database = process.env.ODOO_DATABASE;
  const username = process.env.ODOO_USERNAME;
  const apiKey = process.env.ODOO_API_KEY;

  if (!baseUrl || !database || !username || !apiKey) {
    throw new Error(
      "Odoo is not configured. Supply approved Odoo connection settings before enabling an integration.",
    );
  }

  return { baseUrl, database, username, apiKey };
}
