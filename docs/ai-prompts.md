# AI Prompt Documentation

Curated list of the prompts that influenced design decisions or implementation.

**AI tool:** Claude and ChatGPT

---

### 1. Requirements analysis
- **Stage:** Problem analysis
- **Purpose:** Extract the functional requirements and deliverables from the assignment.
- **Prompt:** "Given this project description, list the functional requirements of a minimal Federated Learning framework, the responsibilities of the coordinator, participants and management client, and the deliverables for each phase."
- **Result & use:** We used the answer to write our requirements (F1–F8), split the work into 7 stages and set up the repository structure.

### 2. Monolithic design
- **Stage:** Monolithic design
- **Purpose:** Define the components, classes and data structures of the centralized version.
- **Prompt:** "Design the classes for a single-process FL application (registry, job manager, FedAvg aggregator, participants) so that each data class can later map to a Protobuf message. Keep the diagrams simple."
- **Result & use:** We reviewed the proposed classes, simplified them, and kept the monolith architecture and class diagrams.

### 3. Monolithic implementation
- **Stage:** Monolithic implementation
- **Purpose:** Implement the centralized application from the class diagram.
- **Prompt:** "Implement the class diagram in Python using dataclasses and weighted FedAvg aggregation, with multi-round support. Validate with the example from the brief (10, 20, 30 → 20)."
- **Result & use:** `monolith/main.py`. We ran it, checked the expected output `global weight = 20.0`, and asked a follow-up question to understand why the job id changes on every run (it is a unique uuid-based id).

### 4. Distributed architecture
- **Stage:** Distributed architecture
- **Purpose:** Split the monolith into independent gRPC services.
- **Prompt:** "Map the monolith components to three independent processes (coordinator as the only gRPC server, CLI and participants as clients using pull-based polling). Produce an architecture diagram and a sequence diagram of the demo scenario."
- **Result & use:** Distributed architecture and sequence diagrams. We chose a star topology with polling, so that only the coordinator needs to expose a port.

### 5. gRPC contract
- **Stage:** Protocol design
- **Purpose:** Define the service interface and messages.
- **Prompt:** "Write a proto3 contract for the coordinator with RegisterParticipant, CreateExperiment, StartTraining, GetTrainingTask, SubmitTrainingResult and GetTrainingStatus. Support polling with an empty-task response and expose round progress in the status."
- **Result & use:** `proto/fl.proto` (6 RPCs, `JobStatus` enum, `has_task` flag) and the class ↔ Protobuf mapping diagram. We verified that it compiles for Python and loads in Node.js.

### 6. Coordinator service
- **Stage:** Distributed implementation
- **Purpose:** Implement the coordinator gRPC server in Python.
- **Prompt:** "Implement the Coordinator servicer in Python: in-memory job state protected by a lock for concurrent calls, round-based FedAvg aggregation, input validation, and timestamped logs that make each RPC visible during the demo."
- **Result & use:** `coordinator/server.py` and `scripts/generate_proto.sh`. We tested the server on its own before the clients existed.

### 7. CLI client
- **Stage:** Distributed implementation
- **Contributor:** Wadan Ali
- **Purpose:** Implement the management client in Python.
- **Prompt:** "Write the CLI client in Python as a gRPC client of the coordinator, with register, create, start and status commands, a configurable coordinator address, and clear error messages when the coordinator is unreachable or a job id is unknown."
- **Result & use:** `client/cli.py`. Wadan integrated it into the repository, tested it against the coordinator, and added comments explaining the command handling and the gRPC calls.

### 8. Participant service
- **Stage:** Distributed implementation
- **Contributor:** Kondi Kaled Abodji
- **Purpose:** Implement the participant in Node.js (second language).
- **Prompt:** "Write the participant in Node.js as a gRPC client that loads fl.proto at runtime, polls GetTrainingTask every two seconds, computes the mean of its private local data and submits only the local weight and sample count."
- **Result & use:** `participant/participant.js`. Kondi built on this starting point and added command-line options (`--id`, `--data`, `--coordinator`, `--interval`), input validation and an async polling loop, then documented the run commands in the README.

### 9. Testing and code review
- **Stage:** Integration and testing
- **Purpose:** Validate the coordinator on its own, then the complete workflow.
- **Prompt:** "Write a test script that simulates the CLI and two participants against the running coordinator. Then review the participant implementation and run the full system end to end, including error cases."
- **Result & use:** Test script (`TEST PASSED`); full run with 2 participants and 2 rounds → `COMPLETED`, global weight 20.0; error cases checked (invalid arguments, coordinator unavailable).

### 10. Debugging the local setup on macOS
- **Stage:** Integration and testing
- **Contributor:** Abdullah Shakeel
- **Purpose:** Fix an error when running the project on a local Mac instead of Codespaces.
- **Prompt:** "Running ./scripts/generate_proto.sh on my Mac fails with `ModuleNotFoundError: No module named 'grpc_tools'`. How do I fix it?"
- **Result & use:** The gRPC packages were not installed locally. Fixed by creating a Python virtual environment (`.venv`) and installing `coordinator/requirements.txt`; the code generation and the coordinator then ran correctly.

### 11. Debugging the connection between machines
- **Stage:** Integration and testing
- **Contributor:** Abdullah Shakeel
- **Purpose:** Run the coordinator and clients on different machines, and fix a connection error.
- **Prompt:** "The server is listening on port 50051, but the CLI returns `ERROR: cannot reach the coordinator at 10:49:139:235:50051`. How can we run the coordinator on one machine and the participants on another, including from GitHub Codespaces?"
- **Result & use:** The IP address was written with colons instead of dots (`10.49.139.235:50051`). We also learned that the server already binds `0.0.0.0`, that clients connect with `--coordinator HOST:PORT`, and that campus networks or firewalls can block the connection (a phone hotspot or Tailscale works around it).