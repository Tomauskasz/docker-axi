const fs = require("node:fs");
const childProcess = require("node:child_process");
const { syncBuiltinESMExports } = require("node:module");

const realSpawnSync = childProcess.spawnSync;

function result(stdout = "", status = 0, stderr = "") {
  return { status, stdout, stderr, error: undefined, signal: null };
}

function fakeDocker(args) {
  const command = args.join(" ");

  if (args[0] === "compose" && args[1] === "-f" && args[3] === "config") return result("web\ndb\n");
  if (command === "version --format {{json .}}") return result('{"Client":{"Version":"28.3.3","Context":"desktop-linux"},"Server":{"Version":"28.3.3"}}\n');
  if (command === "context show") return result("desktop-linux\n");
  if (command === "compose version --short") return result("2.39.2\n");
  if (command === "system df") return result("TYPE TOTAL ACTIVE SIZE RECLAIMABLE\nImages 2 1 100MB 20MB\n");
  if (command === "buildx version") return result("github.com/docker/buildx v0.20.0\n");
  if (command.startsWith("ps -a")) return result([
    '{"ID":"abc123","Names":"web","Image":"app:local","State":"running","Status":"Up 2 minutes","Ports":"0.0.0.0:8080->8080/tcp"}',
    '{"ID":"def456","Names":"db","Image":"postgres:16","State":"exited","Status":"Exited (0)"}'
  ].join("\n") + "\n");
  if (command.startsWith("images -q")) return result("img1\nimg2\n");
  if (command.startsWith("images --format")) return result('{"ID":"img1","Repository":"app","Tag":"local","Size":"100MB","CreatedSince":"1 hour ago"}\n');
  if (command.startsWith("volume ls")) return result("vol1\n");
  if (command.startsWith("network ls")) return result("net1\nnet2\n");
  if (command.startsWith("logs --tail")) return result(`TOKEN=supersecret\n${"x".repeat(1800)}\n`);
  if (command === "inspect web") return result('[{"Name":"/web","Config":{"Image":"app:local","Labels":{"PASSWORD":"secret","com.example":"ok"}},"State":{"Status":"running"},"NetworkSettings":{"Ports":{"8080/tcp":[{"HostPort":"8080"}]}}}]\n');
  if (command.startsWith("volume inspect")) return result('[{"Name":"vol1","Driver":"local","Mountpoint":"/var/lib/docker/volumes/vol1/_data"}]\n');
  if (command.startsWith("network inspect")) return result('[{"Name":"net1","Driver":"bridge","Scope":"local"}]\n');
  if (command.startsWith("build -f")) return result("built image\n");
  if (command.startsWith("run --rm")) return result("container started\n");
  if (command.startsWith("exec web")) return result("exec output\n");
  if (command.startsWith("container prune")) return result("Deleted Containers: abc123\n");
  if (command.startsWith("image prune")) return result("Deleted Images: img1\n");
  if (command.startsWith("builder prune")) return result("Deleted build cache\n");
  return result(`docker ok ${command}\n`);
}

childProcess.spawnSync = function spawnSync(command, args = [], options = {}) {
  if (process.env.DOCKER_AXI_FAKE_DOCKER === "1" && (command === "docker" || command === "docker-compose")) {
    if (process.env.DOCKER_AXI_FAKE_CALLED_FILE) fs.appendFileSync(process.env.DOCKER_AXI_FAKE_CALLED_FILE, `${command}\n`);
    return command === "docker-compose" ? result("2.39.2-legacy\n") : fakeDocker(args);
  }
  return realSpawnSync(command, args, options);
};

syncBuiltinESMExports();
