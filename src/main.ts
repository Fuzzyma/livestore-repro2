import { makePersistedAdapter } from "@livestore/adapter-web";
import LiveStoreSharedWorker from "@livestore/adapter-web/shared-worker?sharedworker";
import type { Store } from "@livestore/livestore";
import { createStorePromise, queryDb } from "@livestore/livestore";
import LiveStoreWorker from "./livestore.worker?worker";
import { events, schema, nodeTable, history } from "./schema";

const importBtn = document.getElementById("importBtn") as HTMLButtonElement;
const statusDiv = document.getElementById("status") as HTMLDivElement;
const logsDiv = document.getElementById("logs") as HTMLDivElement;

let store: Store | null = null;

// Helper functions
function log(message: string) {
  const timestamp = new Date().toISOString().split("T")[1].split(".")[0];
  logsDiv.textContent += `[${timestamp}] ${message}\n`;
  logsDiv.scrollTop = logsDiv.scrollHeight;
  console.log(message);
}

function setStatus(message: string, type: "loading" | "success" | "error") {
  statusDiv.textContent = message;
  statusDiv.className = `status ${type}`;
  statusDiv.style.display = "block";
}

async function createLiveStore(storeId: string): Promise<Store> {
  const adapter = makePersistedAdapter({
    storage: { type: "opfs" },
    worker: LiveStoreWorker,
    sharedWorker: LiveStoreSharedWorker,
  });

  const createdStore = await createStorePromise({
    schema,
    storeId,
    adapter,
    disableDevtools: true,
    batchUpdates: (run: () => void) => run(),
    onBootStatus: (status: any) => {
      log(`LiveStore boot status: ${status.stage}`);
    },
  });

  return createdStore as any;
}

// Setup sync monitoring and logging
function setupSyncMonitoring(store: Store) {
  log("Setting up sync monitoring...");

  // Subscribe to table changes using proper LiveStore queries
  try {
    // Monitor nodes table
    const nodesQuery = queryDb(() => nodeTable.select(), {
      label: "sync-nodes",
      deps: ["nodes"],
    });
    store.subscribe(nodesQuery as any, (nodes: any) => {
      const nodeArray = Array.from(nodes);
      log(`[SYNC] Nodes table updated - ${nodeArray.length} total nodes`);
      if (nodeArray.length > 0) {
        const recentNodes = nodeArray
          .slice(-3)
          .map((n: any) => `${n.id.substring(0, 8)}`);
        log(`[SYNC] Recent nodes: ${recentNodes.join(", ")}`);
      }
    });

    // Monitor history for sync activity
    const historyQuery = queryDb(
      () => history.select().orderBy("id", "desc").limit(5),
      {
        label: "sync-history",
        deps: ["history"],
      }
    );
    store.subscribe(historyQuery as any, (historyEntries: any) => {
      const historyArray = Array.from(historyEntries);
      if (historyArray.length > 0) {
        const recent = historyArray[0] as any;
        log(`[SYNC] Latest history entry: (id: ${recent.id})`);
      }
    });

    log("[SYNC] Successfully subscribed to all table changes");
  } catch (error) {
    log(`[SYNC] Error setting up table subscriptions: ${error}`);
  }
}

// Create LiveStore
async function createLiveStoreInstance() {
  try {
    setStatus("Creating LiveStore...", "loading");
    log("Starting LiveStore creation");
    // Use location path as store ID, defaulting to 'default-store' for root
    let storeId = window.location.pathname;
    if (storeId === "/") {
      storeId = "default-store";
    } else {
      // Remove leading slash and sanitize for use as store ID
      storeId = storeId.substring(1).replace(/[^a-zA-Z0-9-_]/g, "-");
    }
    log(`Creating LiveStore with storeId: ${storeId}`);

    // Create real LiveStore
    store = await createLiveStore(storeId);
    (window as any).store = store;
    log("LiveStore created successfully");

    // Add sync monitoring
    setupSyncMonitoring(store);

    setStatus("LiveStore created!.", "success");
  } catch (error) {
    log(`Error creating LiveStore: ${error}`);
    setStatus("Failed to create LiveStore", "error");
    console.error("LiveStore creation error:", error);
  }
}

// Sample data generation
function generateData() {
  // 140 works. 150 doesnt
  return Array.from({ length: 150 }, () => {
    return { id: crypto.randomUUID() };
  });
}

// Import slides function (simplified version)
function importNodes(srcNodes: any[]) {
  if (!store) {
    throw new Error("Store not initialized");
  }

  log(`Starting import with ${srcNodes.length} nodes`);

  // 40 works, 50 doesnt
  const batchSize = 50;
  for (let i = 0; i < srcNodes.length; i += batchSize) {
    const chunk = srcNodes.slice(i, i + batchSize);
    log(
      `Importing node batch ${Math.floor(i / batchSize) + 1}: ${
        chunk.length
      } nodes`
    );

    store.commit(
      events.nodesImported({
        nodes: chunk,
      })
    );
  }

  log("Import completed successfully!");
}

// Trigger import
function triggerImport() {
  try {
    setStatus("Importing content...", "loading");
    log("=== Starting Import Test ===");

    // Generate sample data
    log("Generating sample data...");
    const nodes = generateData();

    // Call import
    importNodes(nodes);

    setStatus("Import completed successfully!", "success");
    log("=== Import Test Completed ===");
  } catch (error) {
    log(`Error during import: ${error}`);
    setStatus("Import failed", "error");
    console.error("Import error:", error);
  }
}

importBtn.addEventListener("click", triggerImport);

// Auto-create LiveStore on page load
document.addEventListener("DOMContentLoaded", () => {
  createLiveStoreInstance();
});

// Initial log
log("Reproduction ready. Open a second client and then click the button...");
