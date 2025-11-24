import {
  Events,
  makeSchema,
  Schema,
  State,
  type MaterializerResult,
} from "@livestore/livestore";

export const nodeTable = State.SQLite.table({
  name: "nodes",
  columns: {
    id: State.SQLite.text({ primaryKey: true }),
  },
});

export const history = State.SQLite.table({
  name: "history",
  columns: {
    id: State.SQLite.integer({ primaryKey: true }),
  },
});

export const tables = {
  nodes: nodeTable,
  history: history,
};

const addToHistory = (ctx: any) => {
  // get next sequence number
  const lastSeq =
    ctx.query(history.select("id").orderBy("id", "desc").first()) ?? 0;
  const nextSeq = lastSeq + 1;

  console.log("Adding to history:", { nextSeq });

  const historyOp = history.insert({
    id: nextSeq,
  });

  return [historyOp];
};

export const events = {
  nodesImported: Events.synced({
    name: "v1.NodesImported",
    schema: Schema.Struct({
      nodes: Schema.Array(
        Schema.Struct({
          id: Schema.String,
        })
      ),
    }),
  }),
};

const materializers = State.SQLite.materializers(events, {
  "v1.NodesImported": (event, ctx) => {
    console.log("[MATERIALIZER] NodesImported nodes:", event.nodes.length);

    const ops: MaterializerResult[] = [];

    // Insert nodes
    event.nodes.forEach((node) => {
      ops.push(nodeTable.insert(node));
    });

    const historyOps = addToHistory(ctx);

    return [...historyOps, ...ops];
  },
});

const state = State.SQLite.makeState({ tables, materializers });

export const schema = makeSchema({ events, state });
