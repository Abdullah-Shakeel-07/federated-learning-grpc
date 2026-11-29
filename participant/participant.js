/**
 * Participant - a gRPC client of the Coordinator (Node.js).
 *
 * Polls the coordinator for a training task, trains on its PRIVATE local data
 * and sends back only the resulting model parameter (local weight).
 * The local data never leaves this process.
 *
 * Usage:
 *   node participant/participant.js --id A --data 8,10,12
 *
 * Options:
 *   --id ID                   participant id (must be registered with the CLI)
 *   --data X,Y,Z              private local training data (numbers)
 *   --coordinator HOST:PORT   coordinator address (default: localhost:50051)
 *   --interval MS             polling interval in ms (default: 2000)
 */

const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");

// ---------- Command-line arguments ----------

function parseArgs(argv) {
  const args = { coordinator: "localhost:50051", interval: 2000 };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    const value = argv[i + 1];
    if (value === undefined) usage(`missing value for ${key}`);
    if (key === "--id") args.id = value.trim();
    else if (key === "--data") args.data = value.split(",").map(Number);
    else if (key === "--coordinator") args.coordinator = value;
    else if (key === "--interval") args.interval = Number(value);
    else usage(`unknown option ${key}`);
  }
  if (!args.id) usage("--id is required");
  if (!args.data || args.data.length === 0 || args.data.some(Number.isNaN)) {
    usage("--data must be a comma-separated list of numbers, e.g. 8,10,12");
  }
  return args;
}

function usage(error) {
  console.error(`ERROR: ${error}`);
  console.error("Usage: node participant.js --id ID --data X,Y,Z " +
                "[--coordinator HOST:PORT] [--interval MS]");
  process.exit(1);
}

const args = parseArgs(process.argv.slice(2));

function log(msg) {
  const time = new Date().toTimeString().slice(0, 8);
  console.log(`${time} [Participant ${args.id}] ${msg}`);
}

// ---------- gRPC client (proto loaded at runtime, no generated code) ----------

const PROTO_PATH = path.join(__dirname, "..", "proto", "fl.proto");
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,   // keep snake_case field names (participant_id, not participantId)
  longs: Number,
  enums: String,
  defaults: true,   // include default values (e.g. has_task = false)
  oneofs: true,
});
const fl = grpc.loadPackageDefinition(packageDefinition).fl;
const client = new fl.Coordinator(args.coordinator, grpc.credentials.createInsecure());

// Wrap callback-style gRPC calls into Promises
function call(method, request) {
  return new Promise((resolve, reject) => {
    client[method](request, (err, response) => (err ? reject(err) : resolve(response)));
  });
}

// ---------- Local training (same as the monolith) ----------

function train(task) {
  // The model parameter is the mean of the local data.
  const localWeight = args.data.reduce((a, b) => a + b, 0) / args.data.length;
  log(`round ${task.round}: trained on ${args.data.length} samples ` +
      `(global weight received = ${task.global_weight}) -> local weight = ${localWeight}`);
  return localWeight;
}

// ---------- Main loop: poll -> train -> submit ----------

let waitingLogged = false;  // avoid printing "no task" every 2 seconds
let coordinatorDown = false;

async function pollOnce() {
  try {
    const task = await call("GetTrainingTask", { participant_id: args.id });
    if (coordinatorDown) {
      log("coordinator reachable again");
      coordinatorDown = false;
    }

    if (!task.has_task) {
      if (!waitingLogged) {
        log("no task yet, waiting...");
        waitingLogged = true;
      }
      return;
    }
    waitingLogged = false;
    log(`received task: ${task.job_id}, round ${task.round}`);

    const localWeight = train(task);

    const res = await call("SubmitTrainingResult", {
      participant_id: args.id,
      job_id: task.job_id,
      round: task.round,
      local_weight: localWeight,
      num_samples: args.data.length,
    });
    log(res.accepted ? `result accepted by the coordinator`
                     : `result REJECTED: ${res.message}`);
  } catch (err) {
    if (err.code === grpc.status.UNAVAILABLE) {
      if (!coordinatorDown) {
        log(`cannot reach the coordinator at ${args.coordinator}, retrying...`);
        coordinatorDown = true;
      }
    } else {
      log(`ERROR: ${err.details || err.message}`);
    }
  }
}

async function main() {
  log(`started - coordinator ${args.coordinator}, ${args.data.length} local samples, ` +
      `polling every ${args.interval} ms`);
  // Sequential loop: the next poll starts only after the previous one finished
  for (;;) {
    await pollOnce();
    await new Promise((r) => setTimeout(r, args.interval));
  }
}

process.on("SIGINT", () => {
  log("stopped");
  process.exit(0);
});

main();
