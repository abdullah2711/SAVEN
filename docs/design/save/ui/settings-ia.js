// Settings information architecture shared by the settings page and the access
// module. Categories group existing settings pages; module links cover settings
// that still live with their operational module. The overview is the entry point.
export const SETTINGS_CATEGORIES = [
  {id: 'business', name: 'Business setup', description: 'Implementation guide, legal identity, addresses, currency, fiscal year, periods and the working calendar.', pages: [['onboarding', 'Implementation guide'], ['company', 'Company'], ['periods', 'Periods']]},
  {id: 'features', name: 'Features & workflows', description: 'Capability catalogue, presets, dependencies, effective dates and configuration history.', pages: [['features', 'Features & workflows']]},
  {id: 'accounting', name: 'Accounting', description: 'Control accounts, numbering, dimensions, forms and saved views for the books.', pages: [['accounting', 'Accounting'], ['forms', 'Forms & fields'], ['views', 'Saved views']]},
  {id: 'sales-purchases', name: 'Sales & purchases', description: 'Document defaults, approval policy, numbering and the connected selling/buying workflows.', pages: [['sales-purchases', 'Sales & purchases']]},
  {id: 'items-production', name: 'Items & production', description: 'Costing, negative stock, warehouses, item defaults, BOM policy and production accounts.', pages: [['inventory', 'Items'], ['manufacturing', 'Production']]},
  {id: 'assets', name: 'Assets', description: 'Asset groups, depreciation defaults, capitalization policy, custody and disposal.', pages: [['assets-settings', 'Assets']]},
  {id: 'pos', name: 'Point of sale', description: 'Profiles, payment methods, discounts, sessions, receipts and statutory defaults.', pages: [['pos-settings', 'Point of sale']]},
  {id: 'tax', name: 'Tax', description: 'Rules, authorities, control accounts, withholding, advance tax, closing and reconciliation.', pages: [['tax-settings', 'Tax']]},
  {id: 'people-access', name: 'People & access', description: 'Users, role templates, resource scope, financial authority, effective access and history.', pages: [['people', 'Users'], ['roles', 'Roles'], ['resource-access', 'Resource access'], ['approval-authority', 'Approval authority'], ['effective-access', 'Effective access'], ['access-history', 'Access history']]},
  {id: 'documents-print', name: 'Documents & print', description: 'Template register, document defaults, letterhead, page formats and communication.', pages: [['print', 'Print & templates'], ['communications', 'Communications']]},
  {id: 'integrations', name: 'Integrations', description: 'Statutory connectors, external systems, mapping, execution logs, exceptions and reconciliation.', pages: [['integration-settings', 'Integrations']]},
  {id: 'administration', name: 'Administration', description: 'Audit, export, backup, recovery, subscription and support boundaries.', pages: [['administration-settings', 'Administration']]},
];

export const SETTINGS_TABS = [['overview', 'Overview'], ...SETTINGS_CATEGORIES.flatMap((category) => category.pages)];

export const settingsCategoryFor = (page) => SETTINGS_CATEGORIES.find((category) => category.pages.some(([id]) => id === page)) || null;
