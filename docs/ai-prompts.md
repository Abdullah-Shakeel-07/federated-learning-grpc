# AI Prompt Documentation

Curated list of the prompts that influenced design decisions or implementation.
Prompts are condensed from longer conversations.

**AI tool:** Claude and chatGPT

---

### 1. Requirements analysis
- **Stage:** Problem analysis
- **Purpose:** Extract the functional requirements and deliverables from the assignment.
- **Prompt:** "Given this project description, list the functional requirements of a minimal Federated Learning framework, the responsibilities of the coordinator, participants and management client, and the deliverables for each phase."
- **Result & use:** Requirements F1–F8 and the 7-stage plan. Used to write `docs/01-analysis.md` and organize the repository.

### 2. Monolithic design
- **Stage:** Monolithic design
- **Purpose:** Define the components, classes and data structures of the centralized version.
- **Prompt:** "Design the classes for a single-process FL application (registry, job manager, FedAvg aggregator, participants) so that each data class can later map to a Protobuf message. Produce an architecture diagram and a class diagram."
- **Result & use:** `01-monolith-architecture.png` and `02-class-diagram.png`, reviewed and kept simple.

### 3. Monolithic implementation
- **Stage:** Monolithic implementation
- **Purpose:** Implement the centralized application from the class diagram.
- **Prompt:** "Implement the class diagram in Python using dataclasses and weighted FedAvg aggregation, with multi-round support. Validate with the example from the brief (10, 20, 30 → 20)."
- **Result & use:** `monolith/main.py`, verified to output `global weight = 20.0`.

### 4. Distributed architecture
- **Stage:** Distributed architecture
- **Purpose:** Split the monolith into independent gRPC services.
- **Prompt:** "Map the monolith components to three independent processes (coordinator as the only gRPC server, CLI and participants as clients using pull-based polling). Produce an architecture diagram and a sequence diagram of the demo scenario."
- **Result & use:** `03-distributed-architecture.png` and `04-sequence-diagram.png`. We chose a star topology with participants polling, so only the coordinator needs to expose a port.

### 5. gRPC contract
- **Stage:** Protocol design
- **Purpose:** Define the service interface and messages.
- **Prompt:** "Write a proto3 contract for the coordinator with RegisterParticipant, CreateExperiment, StartTraining, GetTrainingTask, SubmitTrainingResult and GetTrainingStatus. Support polling with an empty-task response and expose round progress in the status."
- **Result & use:** `proto/fl.proto` (6 RPCs, `JobStatus` enum, `has_task` flag) and `05-class-proto-mapping.png`. Checked that it compiles for Python and loads in Node.js.

### 6. Coordinator service
- **Stage:** Distributed implementation
- **Purpose:** Implement the coordinator gRPC server in Python.
- **Prompt:** "Implement the Coordinator servicer in Python: in-memory job state protected by a lock for concurrent calls, round-based FedAvg aggregation, input validation, and timestamped logs that make each RPC visible during the demo."
- **Result & use:** `coordinator/server.py` and `scripts/generate_proto.sh` for code generation.

### 7. CLI client
- **Stage:** Distributed implementation
- **Contributor:** Wadan Ali
- **Purpose:** Implement the management client in Python.
- **Prompt:** *(to be completed by Wadan Ali)*
- **Result & use:** `client/cli.py` with `register`, `create`, `start` and `status` commands.

### 8. Participant service
- **Stage:** Distributed implementation
- **Contributor:** Kondi Kaled Abodji
- **Purpose:** Implement the participant in Node.js (second language).
- **Prompt:** *(to be completed by Kondi Kaled Abodji)*
- **Result & use:** `participant/participant.js` with a polling loop, local training on private data and result submission.

### 9. Testing and code review
- **Stage:** Integration and testing
- **Purpose:** Validate the coordinator on its own, then the complete workflow.
- **Prompt:** "Write a test script that simulates the CLI and two participants against the running coordinator. Then review the participant implementation and run the full system end to end, including error cases."
- **Result & use:** Test script (`TEST PASSED`); full run with 2 participants and 2 rounds → `COMPLETED`, global weight 20.0; error cases checked (invalid arguments, coordinator unavailable).

### 10. Deployment across machines
- **Stage:** Integration and testing
- **Purpose:** Run the components on separate machines and set up the dev environment.
- **Prompt:** "How can we run the coordinator and participants on different machines, including from GitHub Codespaces? Also set up a devcontainer so a new environment installs dependencies and generates the gRPC code automatically."
- **Result & use:** Components connected with `--coordinator HOST:PORT` (server binds `0.0.0.0`); Tailscale option for Codespaces; `.devcontainer/devcontainer.json`; local setup with a Python virtual environment.
