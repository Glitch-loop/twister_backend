import fs from "node:fs";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";
import { WorkDaysModel } from "../models/models_new_schema/work-days.model";
import { TransactionsModel } from "../models/models_new_schema/transactions.model";
import { TransactionDescriptionsModel } from "../models/models_new_schema/transaction-descriptions.model";
import { InventoryOperationsModel } from "../models/models_new_schema/inventory-operations.model";
import { InventoryOperationDescriptionsModel } from "../models/models_new_schema/inventory-operation-descriptions.model";
import { WorkDayOperationHistoricModel } from "../models/models_new_schema/work-day-operation-historic.model";

import { ROUTE_INVENTORY_OPERATION_TYPE } from "../../src/inventories/core/enums/route-inventory-operation-type.enum";
import { MOVEMENT_TYPE_ENUM } from "../../src/inventories/core/enums/movement-type.enum";
import { INVENTORY_CONTEXT_ENUM } from "../../src/inventories/core/enums/inventory-context.enum";

type SupabaseClientType = ReturnType<typeof createClient>;
type TableRow = Record<string, unknown>;

type NewDatabaseTableType =
  | "work_days"
  | "transactions"
  | "transaction_descriptions"
  | "inventory_operations"
  | "inventory_operation_descriptions"
  | "work_day_operations_historic";

type RuntimeInsertClient = {
  from: (tableName: string) => {
    insert: (rows: object[]) => Promise<{ error: { message: string } | null }>;
  };
};

type CsvRecord = {
  phase_order: string;
  phase_name: string;
  entity_name: string;
  row_order: string;
  record_id: string;
  is_synced: string;
  is_deleted: string;
  updated_at: string;
  payload: string;
};

type WorkDayPayload = {
  id_work_day: string;
  start_date: string;
  finish_date?: string | null;
  start_petty_cash: number;
  final_petty_cash?: number | null;
  id_route_day: string;
  id_user: string;
  id_payment_stub?: string | null;
};

type TransactionDescriptionPayload = {
  id_transaction_description: string;
  id_transaction?: string;
  id_product: string;
  id_transaction_operation_type: string;
  price_at_moment: number;
  cost_at_moment?: number;
  quantity: number;
  created_at: string;
};

type TransactionPayload = {
  id_transaction: string;
  state: string | number;
  received_amount: number;
  created_at: string;
  id_location?: string | null;
  id_client?: string;
  id_work_day: string;
  id_payment_method: string;
  id_payment_schema: string;
  latitude?: string | null;
  longitude?: string | null;
  created_by?: string | null;
  cfdi?: string | null;
  id_invoice_concept?: string | null;
  transaction_descriptions?: TransactionDescriptionPayload[];
};

type InventoryOperationDescriptionPayload = {
  id_product_operation_description?: string;
  id_inventory_operation_description?: string;
  id_inventory_operation?: string;
  id_product: string;
  quantity: number;
  price_at_moment: number;
  cost_at_moment?: number;
  created_at: string;
};

type InventoryOperationPayload = {
  id_inventory_operation: string;
  date: string;
  id_user?: string;
  id_work_day?: string;
  id_inventory_operation_type?: string;
  movement_type?: number;
  id_inventory_origin?: string;
  id_inventory_target?: string;
  inventory_operation_reference?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  document_reference?: string | null;
  inventory_operation_descriptions?: InventoryOperationDescriptionPayload[];
};

type DayOperationPayload = {
  id_work_day_operation?: string;
  id_operation_type: string;
  created_at: string;
  id_work_day: string;
  id_route_day: string;
  latitude?: string | null;
  longitude?: string | null;
  id_route_transaction?: string | null;
  id_inventory_operation?: string | null;
  id_location?: string | null;
  id_day_operation_dependent?: string | null;
};

type WorkDayContext = {
  id_user: string;
  id_route_day: string;
};

const DEFAULT_LOCATION_CLIENT_ID = "041c6093-a97b-4f4c-ab8e-6d1e35689555";
const DEFAULT_WAREHOUSE_ID = "09064209-234a-4ed7-a249-af97ec8f8bcf";
const DEFAULT_WAREHOUSE_DEVOLUTION_ID = "f890c854-25fa-4b3c-882e-aa5c30fe095a";

function asString(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
    return `${value}`;
  }

  throw new Error("Expected a primitive value that can be converted to string.");
}

function asNullableString(value: unknown): string | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  return asString(value);
}

function asNumber(value: unknown): number {
  const parsed = Number(value);
  if (Number.isNaN(parsed)) {
    throw new Error(`Expected a numeric value, received '${String(value)}'.`);
  }
  return parsed;
}

function getRequiredEnv(...names: string[]): string {
  for (const name of names) {
    const value = process.env[name];
    if (value) {
      return value;
    }
  }

  throw new Error(`Missing required environment variable. Checked: ${names.join(", ")}`);
}

function parseCsv(content: string): CsvRecord[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];

    if (char === "\"") {
      const nextChar = content[index + 1];
      if (inQuotes && nextChar === "\"") {
        field += "\"";
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (!inQuotes && char === ",") {
      row.push(field);
      field = "";
      continue;
    }

    if (!inQuotes && (char === "\n" || char === "\r")) {
      if (char === "\r" && content[index + 1] === "\n") {
        index += 1;
      }

      row.push(field);
      field = "";

      if (row.some((value) => value.length > 0)) {
        rows.push(row);
      }

      row = [];
      continue;
    }

    field += char;
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  if (rows.length === 0) {
    return [];
  }

  const headers = rows[0].map((value) => value.trim());

  return rows.slice(1).map((values, rowIndex) => {
    const record = {} as Record<string, string>;

    headers.forEach((header, headerIndex) => {
      record[header] = values[headerIndex] ?? "";
    });

    if (!record.payload) {
      throw new Error(`Missing payload on CSV row ${rowIndex + 2}.`);
    }

    return record as CsvRecord;
  });
}

async function fetchAllRowsFromTable(
  client: SupabaseClientType,
  tableName: string,
  pageSize = 1000,
): Promise<TableRow[]> {
  const allRows: TableRow[] = [];
  let from = 0;

  while (true) {
    const to = from + pageSize - 1;
    const { data, error } = await client
      .from(tableName)
      .select("*")
      .range(from, to);

    if (error) {
      throw new Error(`Error retrieving records from table '${tableName}': ${error.message}`);
    }

    const pageRows = (data ?? []) as TableRow[];
    allRows.push(...pageRows);

    if (pageRows.length < pageSize) {
      break;
    }

    from += pageSize;
  }

  return allRows;
}

async function insertRows<T extends object>(
  client: SupabaseClientType,
  tableName: NewDatabaseTableType,
  rows: T[],
): Promise<number> {
  if (rows.length === 0) {
    return 0;
  }

  const chunkSize = 500;
  const runtimeInsertClient = client as unknown as RuntimeInsertClient;

  for (let index = 0; index < rows.length; index += chunkSize) {
    const batch = rows.slice(index, index + chunkSize);
    const { error } = await runtimeInsertClient.from(tableName).insert(batch);
    if (error) {
      throw new Error(`Error inserting into '${tableName}': ${error.message}`);
    }
  }

  return rows.length;
}

async function fetchExistingIds(
  client: SupabaseClientType,
  tableName: NewDatabaseTableType,
  idField: string,
): Promise<Set<string>> {
  const rows = await fetchAllRowsFromTable(client, tableName);
  const ids = new Set<string>();

  rows.forEach((row) => {
    const id = row[idField];
    if (id !== null && id !== undefined) {
      ids.add(asString(id));
    }
  });

  return ids;
}

function parseTransactionState(state: string | number): number {
  if (typeof state === "number") {
    return state;
  }

  const normalized = state.trim().toUpperCase();
  if (normalized === "ACTIVE") {
    return 1;
  }
  if (normalized === "CANCELLED") {
    return 0;
  }

  const numeric = Number(state);
  if (!Number.isNaN(numeric)) {
    return numeric;
  }

  throw new Error(`Unsupported transaction state '${state}'.`);
}

function mapInventoryOperation(
  payload: InventoryOperationPayload,
  workDaysById: Map<string, WorkDayContext>,
  inventoriesByUser: Map<string, Map<number, string>>,
): InventoryOperationsModel {
  if (
    payload.id_inventory_origin &&
    payload.id_inventory_target &&
    payload.movement_type !== undefined
  ) {
    return new InventoryOperationsModel(
      payload.id_inventory_operation,
      asNullableString(payload.document_reference),
      asNumber(payload.movement_type),
      asNullableString(payload.latitude),
      asNullableString(payload.longitude),
      asNullableString(payload.inventory_operation_reference),
      asString(payload.id_user),
      asString(payload.id_inventory_origin),
      asString(payload.id_inventory_target),
      payload.date,
    );
  }

  const workDay = payload.id_work_day ? workDaysById.get(payload.id_work_day) : undefined;
  const idUser = asString(payload.id_user ?? workDay?.id_user);
  const userInventories = inventoriesByUser.get(idUser);

  if (!userInventories) {
    throw new Error(`Inventories for user '${idUser}' were not found.`);
  }

  const reservationInventory = userInventories.get(INVENTORY_CONTEXT_ENUM.PRODUCT_RESERVATION);
  const availableInventory = userInventories.get(INVENTORY_CONTEXT_ENUM.AVAILABLE_FOR_SALE);

  if (!reservationInventory || !availableInventory) {
    throw new Error(`Required inventories were not found for user '${idUser}'.`);
  }

  const operationType = payload.id_inventory_operation_type as ROUTE_INVENTORY_OPERATION_TYPE | undefined;

  let idInventoryOrigin = "";
  let idInventoryTarget = "";

  if (operationType === ROUTE_INVENTORY_OPERATION_TYPE.start_shift_inventory) {
    idInventoryOrigin = reservationInventory;
    idInventoryTarget = availableInventory;
  } else if (operationType === ROUTE_INVENTORY_OPERATION_TYPE.restock_inventory) {
    idInventoryOrigin = DEFAULT_WAREHOUSE_ID;
    idInventoryTarget = availableInventory;
  } else if (operationType === ROUTE_INVENTORY_OPERATION_TYPE.product_devolution_inventory) {
    idInventoryOrigin = availableInventory;
    idInventoryTarget = DEFAULT_WAREHOUSE_DEVOLUTION_ID;
  } else if (operationType === ROUTE_INVENTORY_OPERATION_TYPE.end_shift_inventory) {
    idInventoryOrigin = availableInventory;
    idInventoryTarget = DEFAULT_WAREHOUSE_ID;
  } else {
    throw new Error(`Unsupported inventory operation type '${String(payload.id_inventory_operation_type)}'.`);
  }

  return new InventoryOperationsModel(
    payload.id_inventory_operation,
    null,
    MOVEMENT_TYPE_ENUM.INTERNAL_MOVEMENT,
    null,
    null,
    null,
    idUser,
    idInventoryOrigin,
    idInventoryTarget,
    payload.date,
  );
}

async function replicateFromCsv(): Promise<void> {
  const targetSupabaseUrl = getRequiredEnv("PUBLIC_TARGET_SUPABASE_URL", "PUBLIC_SUPABASE_URL", "SUPABASE_URL");
  const targetSupabaseAnonKey = getRequiredEnv("PUBLIC_TARGET_SUPABASE_ANON_KEY", "PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_ANON_KEY");

  const csvPathFromArg = process.argv[2];
  const csvPathFromEnv = process.env.MANUAL_REPLICATION_CSV_PATH;

  console.log(`[Process] Connecting to target database.`);
  const targetDbClient: SupabaseClientType = createClient(targetSupabaseUrl, targetSupabaseAnonKey);

  let allCsvRows: CsvRecord[] = [];

  if (csvPathFromArg || csvPathFromEnv) {
    const csvPath = path.resolve(csvPathFromArg ?? csvPathFromEnv!);
    console.log(`[Process] Reading CSV file: ${csvPath}`);
    const csvContent = fs.readFileSync(csvPath, "utf8");
    allCsvRows = parseCsv(csvContent).filter((row) => row.payload.trim().length > 0);
  } else {
    const csvDir = path.resolve("migrations/csv");
    const csvFiles = fs.readdirSync(csvDir).filter((f) => f.endsWith(".csv")).sort();
    console.log(`[Process] Reading ${csvFiles.length} CSV file(s) from: ${csvDir}`);
    for (const file of csvFiles) {
      console.log(`[Process] Reading: ${file}`);
      const csvContent = fs.readFileSync(path.join(csvDir, file), "utf8");
      allCsvRows.push(...parseCsv(csvContent).filter((row) => row.payload.trim().length > 0));
    }
  }

  const csvRows = allCsvRows.sort((a, b) => {
    const phaseDiff = Number(a.phase_order) - Number(b.phase_order);
    if (phaseDiff !== 0) {
      return phaseDiff;
    }
    return Number(a.row_order) - Number(b.row_order);
  });
  
  console.log("[Process] Fetching existing data from target database.")
  const existing = {
    workDays: await fetchExistingIds(targetDbClient, "work_days", "id_work_day"),
    transactions: await fetchExistingIds(targetDbClient, "transactions", "id_transaction"),
    transactionDescriptions: await fetchExistingIds(targetDbClient, "transaction_descriptions", "id_transaction_description"),
    inventoryOperations: await fetchExistingIds(targetDbClient, "inventory_operations", "id_inventory_operation"),
    inventoryOperationDescriptions: await fetchExistingIds(targetDbClient, "inventory_operation_descriptions", "id_inventory_operation_description"),
    workDayOperations: await fetchExistingIds(targetDbClient, "work_day_operations_historic", "id_work_day_operation"),
  };

  const workDaysById = new Map<string, WorkDayContext>();
  const workDayRows = await fetchAllRowsFromTable(targetDbClient, "work_days");
  workDayRows.forEach((row) => {
    workDaysById.set(asString(row.id_work_day), {
      id_user: asString(row.id_user),
      id_route_day: asString(row.id_route_day),
    });
  });

  const inventoriesByUser = new Map<string, Map<number, string>>();
  const inventoriesRows = await fetchAllRowsFromTable(targetDbClient, "inventories");
  inventoriesRows.forEach((row) => {
    const assignedTo = asNullableString(row.assigned_to);
    if (!assignedTo) {
      return;
    }

    const context = asNumber(row.inventory_context);
    const inventoryId = asString(row.id_inventory);

    if (!inventoriesByUser.has(assignedTo)) {
      inventoriesByUser.set(assignedTo, new Map<number, string>());
    }

    inventoriesByUser.get(assignedTo)?.set(context, inventoryId);
  });

  console.log("[Process] Determining records to insert from csv.");
  const workDayRowsToInsert: WorkDaysModel[] = [];
  const transactionRowsToInsert: TransactionsModel[] = [];
  const transactionDescriptionRowsToInsert: TransactionDescriptionsModel[] = [];
  const inventoryOperationRowsToInsert: InventoryOperationsModel[] = [];
  const inventoryOperationDescriptionRowsToInsert: InventoryOperationDescriptionsModel[] = [];
  const dayOperationRowsToInsert: WorkDayOperationHistoricModel[] = [];

  let current_id_work_day:string|null = null;

  for (const csvRow of csvRows) {
    const payload = JSON.parse(csvRow.payload) as Record<string, unknown>;

    if (csvRow.entity_name === "workday_information") {
      const parsed = payload as unknown as WorkDayPayload;
      current_id_work_day = parsed.id_work_day;

      if (!existing.workDays.has(parsed.id_work_day)) {
        const model = new WorkDaysModel(
          parsed.id_work_day,
          parsed.start_date,
          asNullableString(parsed.finish_date),
          asNumber(parsed.start_petty_cash),
          parsed.final_petty_cash === undefined ? null : asNumber(parsed.final_petty_cash),
          parsed.id_route_day,
          parsed.id_user,
          asNullableString(parsed.id_payment_stub),
        );

        workDayRowsToInsert.push(model);
        existing.workDays.add(parsed.id_work_day);
        workDaysById.set(parsed.id_work_day, {
          id_user: parsed.id_user,
          id_route_day: parsed.id_route_day,
        });
      } else {
        console.log(`[Warning] The work day with id: ${parsed.id_work_day} already exists.`);
      }

      continue;
    }

    if (csvRow.entity_name === "route_transactions") {
      const parsed = payload as unknown as TransactionPayload;

      if (!existing.transactions.has(parsed.id_transaction)) {
        const model = new TransactionsModel(
          parsed.id_transaction,
          asNullableString(parsed.cfdi),
          parseTransactionState(parsed.state),
          asNumber(parsed.received_amount),
          asNullableString(parsed.id_invoice_concept),
          parsed.created_at,
          asNullableString(parsed.id_location),
          asString(parsed.id_client ?? DEFAULT_LOCATION_CLIENT_ID),
          parsed.id_work_day,
          parsed.id_payment_method,
          parsed.id_payment_schema,
          asNullableString(parsed.latitude),
          asNullableString(parsed.longitude),
          asNullableString(parsed.created_by),
        );

        transactionRowsToInsert.push(model);
        existing.transactions.add(parsed.id_transaction);

        (parsed.transaction_descriptions ?? []).forEach((description) => {
          if (!existing.transactionDescriptions.has(description.id_transaction_description)) {
            const model = new TransactionDescriptionsModel(
              description.id_transaction_description,
              parsed.id_transaction,
              description.id_product,
              description.id_transaction_operation_type,
              asNumber(description.price_at_moment),
              asNumber(description.cost_at_moment!), // CSV generated by route vendor's application already includes this field.
              asNumber(description.quantity),
              description.created_at,
            );

            transactionDescriptionRowsToInsert.push(model);
            existing.transactionDescriptions.add(description.id_transaction_description);
          }
        });
      } else {
        console.log(`[Warning] The route transaction with id: ${parsed.id_transaction} already exists.`);
      }

      continue;
    }

    // if (csvRow.entity_name === "id_transaction_description") {
    //   const parsed = payload as unknown as TransactionDescriptionPayload;

    //   if (!existing.transactionDescriptions.has(parsed.id_transaction_description)) {
    //       const model = new TransactionDescriptionsModel(
    //         parsed.id_transaction_description,
    //         parsed.id_transaction!, // CSV generated by route vendor's application already includes this field.
    //         parsed.id_product,
    //         parsed.id_transaction_operation_type,
    //         asNumber(parsed.price_at_moment),
    //         asNumber(parsed.cost_at_moment!), // CSV generated by route vendor's application already includes this field.
    //         asNumber(parsed.quantity),
    //         parsed.created_at,
    //       );

    //       transactionDescriptionRowsToInsert.push(model);
    //       existing.transactionDescriptions.add(parsed.id_transaction_description);
    //   } else {
    //     console.log(`[Warning] The route transaction description with id: ${parsed.id_transaction_description} already exists.`);
    //   }

    //   continue;
    // }

    if (csvRow.entity_name === "inventory_operations") {
      const parsed = payload as unknown as InventoryOperationPayload;

      if (!existing.inventoryOperations.has(parsed.id_inventory_operation)) {
        const model = mapInventoryOperation(parsed, workDaysById, inventoriesByUser);
        inventoryOperationRowsToInsert.push(model);
        existing.inventoryOperations.add(parsed.id_inventory_operation);

      (parsed.inventory_operation_descriptions ?? []).forEach((description) => {
        const id = description.id_product_operation_description ?? description.id_inventory_operation_description;

        if (!id) {
          throw new Error(`Inventory operation description without id in inventory operation '${parsed.id_inventory_operation}'.`);
        }

        if (!existing.inventoryOperationDescriptions.has(id)) {
          const model = new InventoryOperationDescriptionsModel(
            id,
            parsed.id_inventory_operation,
            description.id_product,
            asNumber(description.quantity),
            asNumber(description.price_at_moment),
            asNumber(description.cost_at_moment!), // CSV generated by route vendor's application already includes this field.
            description.created_at,
          );

          inventoryOperationDescriptionRowsToInsert.push(model);
          existing.inventoryOperationDescriptions.add(id);
        }
      });
      } else {
        console.log(`[Warning] The inventory operation with id: ${parsed.id_inventory_operation} already exists.`);
      }

      continue;
    }

    // if (csvRow.entity_name === "id_product_operation_description") {
    //   const parsed = payload as unknown as InventoryOperationDescriptionPayload;

    //   if (!existing.inventoryOperationDescriptions.has(parsed.id_inventory_operation_description!)) {
    //     const model = new InventoryOperationDescriptionsModel(
    //       parsed.id_inventory_operation_description!,
    //       parsed.id_inventory_operation!,
    //       parsed.id_product,
    //       asNumber(parsed.quantity),
    //       asNumber(parsed.price_at_moment),
    //       asNumber(parsed.cost_at_moment!), // CSV generated by route vendor's application already includes this field.
    //       parsed.created_at,
    //     );

    //     inventoryOperationDescriptionRowsToInsert.push(model);
    //     existing.inventoryOperationDescriptions.add(parsed.id_inventory_operation_description!);
    //   } else {
    //     console.log(`[Warning] The inventory operation description with id: ${parsed.id_inventory_operation_description!} already exists.`);
    //   }

    //   continue;
    // }

    if (csvRow.entity_name === "day_operations") {
      const parsed = payload as unknown as DayOperationPayload;
      const idWorkDayOperation = parsed.id_work_day_operation ?? csvRow.record_id;

      if (!existing.workDayOperations.has(idWorkDayOperation)) {
        if (current_id_work_day === null && parsed.id_work_day === undefined) 
          throw new Error(`Error at moment of replicating day operation with id: ${idWorkDayOperation}. It was not possible to identify the work day operation.`)
        
        if (parsed.id_operation_type === undefined 
        || parsed.id_route_day === undefined
        || parsed.id_route_transaction === undefined
        || parsed.id_inventory_operation === undefined
        || parsed.id_location === undefined
        || parsed.id_day_operation_dependent === undefined) 
          throw new Error(`Error at moment of replicating day operation with id: ${idWorkDayOperation}. It has an undefined field ${JSON.stringify(parsed)}`)

        const model = new WorkDayOperationHistoricModel(
          parsed.id_operation_type,
          parsed.created_at,
          parsed.id_work_day === undefined ? current_id_work_day! : parsed.id_work_day,
          parsed.id_route_day,
          asNullableString(parsed.latitude),
          asNullableString(parsed.longitude),
          asNullableString(parsed.id_route_transaction),
          asNullableString(parsed.id_inventory_operation),
          asNullableString(parsed.id_location),
          asNullableString(parsed.id_day_operation_dependent),
          idWorkDayOperation,
        );

        console.log("model.id_work_day_operation: ", parsed.id_work_day_operation)
        console.log("model.id_workday: ", model.id_work_day)
        console.log("model.id_operation_type: ", model.id_operation_type)
        console.log("model.id_work_day_operation (null): ", parsed.id_work_day_operation === null)
        console.log("model.id_workday (null): ", model.id_work_day === null)
        console.log("model.id_operation_type (null): ", model.id_operation_type === null)
        

        dayOperationRowsToInsert.push(model);
        existing.workDayOperations.add(idWorkDayOperation);
      }

      continue;
    }

    if (csvRow.entity_name === "id_product_operation_description" || csvRow.entity_name === "id_transaction_description") { 
      continue;
    }

    console.warn(`[Warning] Unsupported entity_name '${csvRow.entity_name}', row '${csvRow.row_order}'. It was skipped.`);
  }

  console.log(`[Process] Records prepared:`);
  console.log(`  work_days: ${workDayRowsToInsert.length}`);
  console.log(`  transactions: ${transactionRowsToInsert.length}`);
  console.log(`  transaction_descriptions: ${transactionDescriptionRowsToInsert.length}`);
  console.log(`  inventory_operations: ${inventoryOperationRowsToInsert.length}`);
  console.log(`  inventory_operation_descriptions: ${inventoryOperationDescriptionRowsToInsert.length}`);
  console.log(`  work_day_operations_historic: ${dayOperationRowsToInsert.length}`);

  await insertRows(targetDbClient, "work_days", workDayRowsToInsert);
  await insertRows(targetDbClient, "transactions", transactionRowsToInsert);
  await insertRows(targetDbClient, "inventory_operations", inventoryOperationRowsToInsert);
  await insertRows(targetDbClient, "transaction_descriptions", transactionDescriptionRowsToInsert);
  await insertRows(targetDbClient, "inventory_operation_descriptions", inventoryOperationDescriptionRowsToInsert);
  await insertRows(targetDbClient, "work_day_operations_historic", dayOperationRowsToInsert);

  console.log("[Process] Manual replication from CSV finished successfully.");
}

replicateFromCsv().catch((error) => {
  console.error("Manual replication failed:", error);
  process.exitCode = 1;
});
