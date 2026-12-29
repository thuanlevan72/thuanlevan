export type HackerMode = 'speed' | 'practice';

export type KnowledgeDomainId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface KnowledgeDomainDef {
  id: KnowledgeDomainId;
  shortName: string;
  title: string;
  subtitle: string;
  color: string;
}

export const KNOWLEDGE_DOMAINS: readonly KnowledgeDomainDef[] = [
  { id: 1, shortName: '1. Linux Cơ Bản', title: '1. Linux Fundamentals', subtitle: 'Tệp ẩn, thư mục, lọc log (ls, cd, grep, tail, find)', color: '#4ADE80' },
  { id: 2, shortName: '2. Bash Script', title: '2. Bash Scripting', subtitle: 'Tự động hóa, chmod +x, pipe đa tầng |, biến môi trường', color: '#38BDF8' },
  { id: 3, shortName: '3. SysAdmin', title: '3. System Administration', subtitle: 'Tiến trình, ổ đĩa, systemd, cron (ps, kill, df, du, rm)', color: '#FBBF24' },
  { id: 4, shortName: '4. Networking', title: '4. Networking', subtitle: 'Cổng socket, định tuyến IP & thông tuyến (ss, ip, ping)', color: '#22D3EE' },
  { id: 5, shortName: '5. Docker', title: '5. Docker & Container', subtitle: 'Quản lý container (docker ps, logs, exec, restart)', color: '#60A5FA' },
  { id: 6, shortName: '6. Web & Deploy', title: '6. Web Server & Deployment', subtitle: 'Cấu hình Nginx, kiểm tra HTTP, deploy (nginx -t, curl, pm2)', color: '#C084FC' },
  { id: 7, shortName: '7. Security', title: '7. Linux Security', subtitle: 'Tường lửa UFW allow/deny, SSH 600, giải mã Base64', color: '#FB7185' },
  { id: 8, shortName: '8. DevOps Cloud', title: '8. DevOps & Cloud', subtitle: 'Kubernetes & Hạ tầng (kubectl get/logs/scale, terraform)', color: '#F97316' },
];

export interface VirtualFile {
  path: string;
  name: string;
  dir: string;
  permissions: string;
  owner: string;
  group?: string;
  size: string;
  hidden?: boolean;
  executable?: boolean;
  requiresExecToReveal?: boolean;
  isJunkBomb?: boolean;
  deleted?: boolean;
  content: string;
  execOutput?: string;
  highlightCode?: string;
  archiveEntries?: {
    name: string;
    content: string;
    permissions?: string;
    size?: string;
  }[];
}

export interface VirtualProcess {
  pid: number;
  user: string;
  cpu: string;
  mem: string;
  command: string;
  isThreat: boolean;
  killed: boolean;
  traceBoostPerSec: number;
}

export interface VirtualPort {
  port: number;
  proto: 'tcp' | 'udp';
  service: string;
  state: 'OPEN' | 'VULN' | 'LOCKED';
  bypassed: boolean;
  needsBypass: boolean;
  note: string;
}

export interface AsciiBridgeNode {
  id: string;
  port: number;
  label: string;
  connected: boolean;
  requiresBypassPort?: number;
}

export interface VirtualContainer {
  id: string;
  name: string;
  image: string;
  status: string;
  ports: string;
  logs: string;
  restarted: boolean;
}

export interface VirtualK8sPod {
  name: string;
  ready: string;
  status: 'Running' | 'CrashLoopBackOff' | 'Pending';
  restarts: number;
  logs: string;
}

export interface CommandFlagPart {
  token: string;
  explain: string;
}

export interface UbuntuLessonTip {
  cmd: string;
  syntax: string;
  meaning: string;
  whyUse?: string;
  parts?: CommandFlagPart[];
}

export interface UbuntuCodexEntry {
  key: string;
  domainId: KnowledgeDomainId;
  cmd: string;
  title: string;
  desc: string;
}

export const UBUNTU_CODEX: readonly UbuntuCodexEntry[] = [
  { key: 'ls', domainId: 1, cmd: 'ls -la', title: 'Liệt kê tệp & tệp ẩn', desc: 'Hiển thị tệp ẩn (.) và thư mục con kèm phân quyền Unix.' },
  { key: 'cd', domainId: 1, cmd: 'cd / pwd', title: 'Điều hướng thư mục', desc: 'Di chuyển theo cấu trúc cây thư mục thực và xác định vị trí.' },
  { key: 'mkdir', domainId: 1, cmd: 'mkdir / touch / cp / mv', title: 'Tạo & Sắp xếp tệp', desc: 'Tạo thư mục (-p), tệp rỗng, sao chép (cp) và đổi tên/di chuyển (mv).' },
  { key: 'cat', domainId: 1, cmd: 'cat / tail', title: 'Đọc & soi đuôi log', desc: 'Đọc nhanh nội dung hoặc N dòng cuối cùng mới nhất của syslog.' },
  { key: 'grep', domainId: 1, cmd: 'grep <từ>', title: 'Lọc log cực nhanh', desc: 'Tìm chính xác dòng lỗi giữa hàng nghìn dòng log production.' },
  { key: 'find', domainId: 1, cmd: 'find / -name', title: 'Tìm tệp toàn hệ thống', desc: 'Quét đệ quy mọi thư mục để định vị file cấu hình hoặc key.' },
  { key: 'chmod', domainId: 2, cmd: 'chmod +x', title: 'Cấp quyền chạy script', desc: 'Bật cờ thực thi (x) cho Bash script trước khi chạy ./script.sh.' },
  { key: 'nano', domainId: 2, cmd: 'nano / echo >', title: 'Sửa tệp & Ghi file (>/>>)', desc: 'Mở trình soạn thảo nano trong terminal hoặc ghi/nối dòng cấu hình.' },
  { key: 'pipe', domainId: 2, cmd: 'cmd1 | cmd2 | wc -l', title: 'Ống dẫn Unix Pipe đa tầng', desc: 'Nối nhiều lệnh liên tiếp (grep | wc -l, echo | base64 -d).' },
  { key: 'env', domainId: 2, cmd: 'env / export', title: 'Biến môi trường Shell', desc: 'Kiểm tra biến env rò rỉ hoặc đặt export cấu hình runtime.' },
  { key: 'ps', domainId: 3, cmd: 'ps aux', title: 'Giám sát tiến trình', desc: 'Soi PID, User, %CPU để phát hiện tiến trình treo hoặc chiếm CPU.' },
  { key: 'kill', domainId: 3, cmd: 'kill -9 PID', title: 'Ngắt tiến trình treo', desc: 'Gửi tín hiệu SIGKILL chấm dứt ngay tiến trình gây nghẽn.' },
  { key: 'df', domainId: 3, cmd: 'df -h / du -sh / rm', title: 'Dung lượng đĩa & Dọn rác', desc: 'Kiểm tra phân vùng đầy 99%, đo kích thước file (du -sh) và xóa.' },
  { key: 'apt', domainId: 3, cmd: 'apt update / tar -xzvf', title: 'Cài gói APT & Giải nén', desc: 'Cập nhật kho gói Ubuntu, cài công cụ và giải nén release .tar.gz.' },
  { key: 'systemctl', domainId: 3, cmd: 'systemctl / crontab', title: 'Systemd & Lịch Cron', desc: 'Kiểm tra service systemd bị kẹt, đọc crontab và khởi động lại.' },
  { key: 'ss', domainId: 4, cmd: 'ss -tulpn', title: 'Quét cổng Socket mạng', desc: 'Liệt kê socket TCP/UDP đang lắng nghe trên server.' },
  { key: 'ip', domainId: 4, cmd: 'ip a / ping', title: 'Card mạng & Ping', desc: 'Kiểm tra địa chỉ IP eth0 và độ trễ kết nối tới gateway.' },
  { key: 'docker_ps', domainId: 5, cmd: 'docker ps / logs', title: 'Soi Container & Logs', desc: 'Kiểm tra trạng thái container unhealthy và đọc stdout log.' },
  { key: 'docker_exec', domainId: 5, cmd: 'docker exec / restart', title: 'Gỡ kẹt Container', desc: 'Chạy lệnh vào trong container cô lập hoặc restart phục hồi.' },
  { key: 'nginx', domainId: 6, cmd: 'nginx -t / reload', title: 'Kiểm thử Nginx & Reload', desc: 'Kiểm tra cú pháp app.conf trước khi reload không downtime.' },
  { key: 'curl', domainId: 6, cmd: 'curl -I / git / pm2', title: 'Healthcheck HTTP & PM2', desc: 'Xác minh HTTP 200 OK sau deploy git pull & pm2 restart.' },
  { key: 'ufw', domainId: 7, cmd: 'ufw status / deny / allow', title: 'Tường lửa UFW & SSH 600', desc: 'Chặn IP tấn công SSH brute-force bằng ufw deny và siết chmod 600.' },
  { key: 'chown', domainId: 7, cmd: 'chown / usermod / id', title: 'Chủ sở hữu & Nhóm quyền', desc: 'Sửa chủ sở hữu thư mục (-R user:group) và thêm user vào nhóm docker.' },
  { key: 'ssh', domainId: 7, cmd: 'ssh-keygen / scp', title: 'Khóa SSH & Truyền tệp', desc: 'Tạo cặp khóa Ed25519 và chép file cấu hình bảo mật qua scp.' },
  { key: 'base64', domainId: 7, cmd: 'base64 -d / auth.log', title: 'Giải mã & Truy vết SSH', desc: 'Giải mã payload Base64 và phân tích đăng nhập thất bại auth.log.' },
  { key: 'kubectl', domainId: 8, cmd: 'kubectl get/logs/scale', title: 'Điều phối Kubernetes', desc: 'Xử lý Pod CrashLoopBackOff, xem logs và scale replica.' },
  { key: 'terraform', domainId: 8, cmd: 'terraform apply', title: 'Infrastructure as Code', desc: 'Đồng bộ và khôi phục tài nguyên Cloud an toàn với Terraform.' },
];

export interface LinuxMissionDefinition {
  id: number;
  domainId: KnowledgeDomainId;
  codeName: string;
  title: string;
  subtitle: string;
  briefing: string;
  workContext?: string;
  beginnerSteps?: string[];
  ubuntuTopic: string;
  productionLesson: string;
  baseTracePerSec: number;
  initialCwd: string;
  targetToken: string;
  requireTokenVerify: boolean;
  initialDirectories?: string[];
  initialPackages?: string[];
  initialUserGroups?: string[];
  validateNginxConfigPath?: string;
  requireTargetDir?: string;
  requireExecFile?: string;
  requireServiceRestart?: string;
  requireSafeEnvVar?: string;
  requireJunkClean?: boolean;
  requireBase64Decode?: string;
  requireDockerInspectOrRestart?: string;
  requireNginxValidate?: boolean;
  requirePm2Restart?: boolean;
  requireUfwHarden?: boolean;
  requireChmod600?: string;
  requireK8sScale?: boolean;
  requireTerraformApply?: boolean;
  requireAptPackages?: string[];
  requireDirectories?: string[];
  requireExtractedPaths?: string[];
  requireOwnership?: { path: string; owner: string; group?: string };
  requireUserGroup?: string;
  requireFileEdits?: { path: string; mustContain: string[]; mustNotContain?: string[]; label: string };
  requireSshKeygen?: boolean;
  requireScpTransferred?: boolean;
  requireJournalctlInspect?: string;
  envVars?: Record<string, string>;
  crontabLines?: string[];
  diskUsagePct?: number;
  containers?: VirtualContainer[];
  k8sPods?: VirtualK8sPod[];
  ufwRules?: string[];
  files: VirtualFile[];
  processes: VirtualProcess[];
  ports: VirtualPort[];
  bridges: AsciiBridgeNode[];
  lessonTips: UbuntuLessonTip[];
  quickCommands: string[];
}

export interface TerminalLogLine {
  id: string;
  kind: 'cmd' | 'info' | 'success' | 'warn' | 'error' | 'noise' | 'ascii' | 'hint';
  text: string;
}

export interface MissionRuntimeState {
  missionIndex: number;
  cwd: string;
  tracePercent: number;
  traceFreezeTimer: number;
  combo: number;
  maxCombo: number;
  exploitPoints: number;
  score: number;
  commandsExecuted: number;
  validCommandsCount: number;
  mistakesCount: number;
  learnedCommands: string[];
  commandHistory: string[];
  directories: string[];
  installedPackages: string[];
  aptUpdated: boolean;
  userGroups: string[];
  files: VirtualFile[];
  processes: VirtualProcess[];
  ports: VirtualPort[];
  bridges: AsciiBridgeNode[];
  containers: VirtualContainer[];
  k8sPods: VirtualK8sPod[];
  ufwRules: string[];
  envVars: Record<string, string>;
  diskUsagePct: number;
  visitedTargetDir: boolean;
  scannedPorts: boolean;
  inspectedProcesses: boolean;
  executedScript: boolean;
  restartedService: boolean;
  safeEnvSet: boolean;
  cleanedJunk: boolean;
  decodedCipher: boolean;
  dockerHandled: boolean;
  nginxValidated: boolean;
  pm2Restarted: boolean;
  ufwHardened: boolean;
  sshKeyHardened: boolean;
  sshKeyGenerated: boolean;
  scpTransferred: boolean;
  journalInspected: boolean;
  k8sScaled: boolean;
  terraformApplied: boolean;
  crackedToken: boolean;
  logs: TerminalLogLine[];
  missionElapsedSec: number;
}

export interface MissionObjectivesStatus {
  steps: {
    id: string;
    label: string;
    done: boolean;
  }[];
  allComplete: boolean;
}

const MAN_PAGES: Record<string, string> = {
  ls: 'ls [-la] [dir] — Liệt kê tệp và thư mục. Cờ -l hiện chi tiết quyền/chủ sở hữu, -a hiện tệp ẩn (.) như .env.',
  cd: 'cd <dir> — Di chuyển tới thư mục đích (hỗ trợ .., ~, đường dẫn tuyệt đối hoặc tương đối).',
  pwd: 'pwd — In ra đường dẫn thư mục hiện tại bạn đang đứng.',
  mkdir: 'mkdir [-p] <dir> — Tạo thư mục mới. Cờ -p tự tạo cả thư mục cha nếu chưa tồn tại.',
  touch: 'touch <file> — Tạo một tệp văn bản rỗng mới trong thư mục hiện tại.',
  cp: 'cp [-r] <nguồn> <đích> — Sao chép tệp hoặc thư mục sang vị trí/tên mới (dùng -r cho thư mục).',
  mv: 'mv <nguồn> <đích> — Di chuyển tệp sang thư mục khác hoặc đổi tên tệp.',
  nano: 'nano <file> — Mở trình soạn thảo văn bản trực tiếp trong terminal để sửa file cấu hình (.conf, .env).',
  vi: 'vi <file> / nano <file> — Mở trình soạn thảo tệp cấu hình.',
  whoami: 'whoami — Hiển thị tên tài khoản người dùng đang đăng nhập (ví dụ: ubuntu).',
  id: 'id — Xem UID, GID và các nhóm quyền (như sudo, docker, www-data) của tài khoản hiện tại.',
  uname: 'uname -a — Xem phiên bản nhân Linux Kernel và kiến trúc CPU của máy chủ.',
  free: 'free -h — Kiểm tra dung lượng RAM đang dùng và còn trống (đơn vị dễ đọc GB/MB).',
  uptime: 'uptime — Xem máy chủ đã chạy liên tục bao lâu và mức tải trung bình (load average).',
  top: 'top — Bảng theo dõi tiến trình và mức tiêu thụ CPU/RAM theo thời gian thực.',
  date: 'date — Hiển thị ngày giờ hệ thống hiện tại của máy chủ.',
  cat: 'cat <file> — In toàn bộ nội dung tệp văn bản nhỏ ra màn hình.',
  tail: 'tail [-n N] <file> — Xem N dòng cuối cùng mới nhất của file log (tránh treo terminal khi file nặng).',
  head: 'head [-n N] <file> — Xem N dòng đầu tiên của tệp.',
  grep: 'grep <từ_khóa> [file] — Lọc các dòng có chứa từ khóa (hoặc dùng sau dấu pipe |).',
  find: 'find <thư_mục> -name <mẫu> — Tìm file đệ quy trên toàn hệ thống theo tên (vd: find / -name *.log).',
  chmod: 'chmod +x <script> | chmod 600 <key> — Cấp quyền chạy script (+x) hoặc siết quyền riêng tư SSH key (600).',
  chown: 'chown [-R] <user>[:group] <path> — Đổi chủ sở hữu và nhóm quyền tệp/thư mục (-R áp dụng đệ quy bên trong).',
  usermod: 'sudo usermod -aG <nhóm> <user> — Thêm người dùng vào nhóm quyền (vd: docker, www-data) mà không mất nhóm cũ.',
  apt: 'sudo apt update && sudo apt install <gói> — Cập nhật danh mục gói phần mềm Ubuntu rồi cài đặt gói mới.',
  dpkg: 'dpkg -l — Liệt kê các gói phần mềm .deb đã cài trên hệ thống.',
  tar: 'tar -xzvf <file.tar.gz> [-C <thư_mục>] — Giải nén gói lưu trữ .tar.gz vào thư mục đích.',
  unzip: 'unzip <file.zip> [-d <thư_mục>] — Giải nén tệp nén định dạng .zip.',
  'ssh-keygen': 'ssh-keygen -t ed25519 — Tạo cặp khóa SSH công khai/riêng tư trong ~/.ssh/.',
  scp: 'scp <tệp_nguồn> <user@host:đường_dẫn> — Truyền tệp an toàn qua giao thức SSH sang máy chủ khác.',
  ssh: 'ssh <user@host> — Kết nối điều khiển máy chủ Ubuntu từ xa qua SSH.',
  ps: 'ps aux — Liệt kê toàn bộ tiến trình đang chạy kèm PID, User và %CPU/%RAM.',
  kill: 'kill -9 <PID> — Gửi tín hiệu SIGKILL buộc dừng tiến trình đang bị treo hoặc ngốn CPU.',
  df: 'df -h — Kiểm tra dung lượng trống/đầy của các phân vùng ổ đĩa (h = human-readable).',
  du: 'du -sh [path] — Đo dung lượng thực tế của tệp/thư mục để tìm file rác gây đầy đĩa.',
  rm: 'rm <file> — Xóa tệp rác hoặc tệp tạm không cần thiết để giải phóng dung lượng đĩa.',
  systemctl: 'systemctl <status|restart|reload> <service> — Kiểm tra và quản lý dịch vụ chạy nền systemd.',
  journalctl: 'journalctl -u <service> — Đọc nhật ký chi tiết của dịch vụ systemd (web-api, nginx...).',
  service: 'service <name> <status|restart> — Quản lý dịch vụ hệ thống (tương đương systemctl trên Ubuntu).',
  crontab: 'crontab -l — Liệt kê các lịch tác vụ chạy ngầm định kỳ (cronjob).',
  ss: 'ss -tulpn — Liệt kê cổng TCP/UDP đang mở lắng nghe và tiến trình sử dụng cổng đó.',
  ip: 'ip a — Xem danh sách card mạng (eth0, lo) và địa chỉ IP của máy chủ.',
  ping: 'ping <host> — Kiểm tra kết nối mạng và độ trễ tới địa chỉ đích.',
  docker: 'docker ps | docker logs <tên> | docker exec <tên> <cmd> | docker restart <tên>',
  nginx: 'nginx -t — Kiểm tra lỗi cú pháp file cấu hình Nginx trước khi nạp lại.',
  curl: 'curl -I <url> — Gửi yêu cầu HTTP kiểm tra mã trạng thái web server (200 OK hay 502).',
  git: 'git pull — Kéo mã nguồn bản vá mới nhất từ kho lưu trữ Git về server.',
  pm2: 'pm2 status | pm2 restart <app> — Giám sát và khởi động lại ứng dụng Node.js trên server.',
  ufw: 'ufw status | ufw allow <port> | ufw deny from <IP> — Quản lý luật tường lửa Ubuntu (UFW).',
  base64: 'echo <chuỗi> | base64 -d — Giải mã dữ liệu dạng Base64 về văn bản gốc.',
  kubectl: 'kubectl get pods | kubectl logs <pod> | kubectl scale --replicas=3',
  terraform: 'terraform apply — Áp dụng cấu hình hạ tầng Cloud (IaC) từ mã nguồn Terraform.',
  verify: 'verify <MÃ> — Xác nhận mã token/kết quả đã tìm thấy từ log để hoàn thành bài học.',
};

export const LINUX_MISSIONS: readonly LinuxMissionDefinition[] = [
  // === 1. LINUX FUNDAMENTALS ===
  {
    id: 1,
    domainId: 1,
    codeName: 'INC-01-HIDDEN-LOG',
    title: 'Bài 01 · Tìm Tệp Log Ẩn & Lọc Dòng Lỗi',
    subtitle: 'Linux Cơ Bản: ls -la, cat & grep',
    briefing:
      'Bạn vừa SSH vào máy chủ để kiểm tra lỗi đăng nhập, nhưng gõ "ls" thường lại chỉ thấy readme.txt. Hãy xem cả tệp ẩn bắt đầu bằng dấu chấm (.), lọc nhanh dòng lỗi và xác nhận mã bằng "verify <MÃ>".',
    workContext:
      'Khi đi làm, file cấu hình (.env, .ssh) và nhiều file log bảo mật bắt đầu bằng dấu chấm nên bị ẩn mặc định trên Linux.',
    beginnerSteps: [
      '1. Gõ "ls -la" để hiện tất cả tệp, kể cả tệp ẩn bắt đầu bằng dấu chấm (.).',
      '2. Dùng "grep ERR .auth_noise.log" để lọc đúng dòng báo lỗi mà không cần đọc hết cả file.',
      '3. Đọc mã trong ngoặc vuông [ERR_...] rồi gõ "verify <MÃ>" để hoàn thành bài học.',
    ],
    ubuntuTopic: 'Xem tệp ẩn (ls -la) & lọc chữ trong log (grep)',
    productionLesson:
      'Trên Ubuntu, mọi tệp bắt đầu bằng dấu chấm (như .env, .bashrc, .auth_noise.log) bị ẩn khỏi "ls" thường. Luôn dùng "ls -la" khi rà soát thư mục server để không bỏ sót cấu hình quan trọng.',
    baseTracePerSec: 0.22,
    initialCwd: '/home/ubuntu',
    targetToken: 'ERR_B74A',
    requireTokenVerify: true,
    files: [
      {
        path: '/home/ubuntu/readme.txt',
        name: 'readme.txt',
        dir: '/home/ubuntu',
        permissions: '-rw-r--r--',
        owner: 'ubuntu',
        size: '412B',
        content: 'Ghi chú bàn giao: File log lỗi đăng nhập là tệp ẩn trong /home/ubuntu. Dùng "ls -la" để thấy tên file rồi lọc dòng ERR.',
      },
      {
        path: '/home/ubuntu/.auth_noise.log',
        name: '.auth_noise.log',
        dir: '/home/ubuntu',
        permissions: '-rw-------',
        owner: 'ubuntu',
        size: '2.4K',
        hidden: true,
        highlightCode: 'ERR_B74A',
        content: [
          '[00:01:02] healthcheck=OK :: worker=node-01',
          '[00:01:04] [WARN] retry auth upstream latency=120ms',
          '[00:01:05] [CRITICAL_ERR] AUTH_GATE_FAULT => TOKEN=[ERR_B74A] :: session_drop',
          '[00:01:06] metrics_flush=OK :: irq_balance=nominal',
        ].join('\n'),
      },
    ],
    processes: [
      { pid: 101, user: 'root', cpu: '0.2', mem: '0.5', command: '/sbin/init --splash', isThreat: false, killed: false, traceBoostPerSec: 0 },
    ],
    ports: [],
    bridges: [],
    lessonTips: [
      {
        cmd: 'ls -la',
        syntax: 'ls -la',
        meaning: 'Liệt kê mọi tệp (kể cả tệp ẩn có dấu chấm) kèm chi tiết quyền và dung lượng.',
        whyUse: 'Tìm nhanh các tệp cấu hình ẩn như .env hoặc .log khi vừa vào thư mục mới.',
        parts: [
          { token: 'ls', explain: 'list: liệt kê danh sách tệp/thư mục' },
          { token: '-l', explain: 'long: hiện quyền, chủ sở hữu, kích thước' },
          { token: '-a', explain: 'all: hiện cả tệp ẩn bắt đầu bằng dấu chấm (.)' },
        ],
      },
      {
        cmd: 'grep ERR .auth_noise.log',
        syntax: 'grep <từ_khóa> <tên_tệp>',
        meaning: 'Chỉ in ra những dòng có chứa chữ ERR thay vì đọc cả tệp dài.',
        whyUse: 'File log thực tế có hàng chục nghìn dòng, grep giúp bắt đúng lỗi trong 1 giây.',
        parts: [
          { token: 'grep', explain: 'lệnh tìm kiếm chuỗi theo từng dòng' },
          { token: 'ERR', explain: 'từ khóa cần tìm' },
          { token: '.auth_noise.log', explain: 'tên tệp muốn lọc nội dung' },
        ],
      },
      {
        cmd: 'verify ERR_B74A',
        syntax: 'verify <MÃ>',
        meaning: 'Xác nhận mã lỗi bạn vừa đọc được từ file log để hoàn thành bài học.',
        parts: [
          { token: 'verify', explain: 'lệnh nộp/xác nhận kết quả bài học' },
          { token: 'ERR_B74A', explain: 'mã tìm thấy trong dòng [CRITICAL_ERR]' },
        ],
      },
    ],
    quickCommands: ['ls -la', 'cat readme.txt', 'grep ERR .auth_noise.log', 'verify ERR_B74A'],
  },
  {
    id: 2,
    domainId: 1,
    codeName: 'INC-02-BACKUP-VAULT',
    title: 'Bài 02 · Tìm File Thất Lạc & Đọc Cuối Log',
    subtitle: 'Linux Cơ Bản: find, cd, pwd & tail',
    briefing:
      'Đồng nghiệp để lại file nhật ký sao lưu (*.log) đâu đó trên máy chủ nhưng bạn không nhớ đường dẫn. Hãy tìm vị trí file đó, di chuyển vào thư mục chứa nó và chỉ đọc 3 dòng mới nhất ở cuối file.',
    workContext:
      'Khi tiếp nhận server mới, kỹ sư thường dùng "find" để tìm file config/log và dùng "tail -n" để xem phần log mới nhất mà không làm treo màn hình.',
    beginnerSteps: [
      '1. Dùng "find / -name *.log" để quét tìm đường dẫn đầy đủ của mọi file .log.',
      '2. Dùng "cd /var/backups/secret" để bước vào thư mục chứa file vừa tìm thấy.',
      '3. Dùng "tail -n 3 backup.log" để đọc 3 dòng cuối cùng, lấy mã rồi gõ "verify <MÃ>".',
    ],
    ubuntuTopic: 'Tìm file toàn ổ đĩa (find), chuyển thư mục (cd) & đọc cuối file (tail)',
    productionLesson:
      'Không nên dùng "cat" với file log nặng vài GB vì sẽ tràn màn hình SSH. Hãy dùng "tail -n 50 <file>" để chỉ đọc N dòng mới nhất ở cuối tệp.',
    baseTracePerSec: 0.24,
    initialCwd: '/home/ubuntu',
    requireTargetDir: '/var/backups/secret',
    targetToken: 'BAK_209K',
    requireTokenVerify: true,
    files: [
      {
        path: '/home/ubuntu/notes.md',
        name: 'notes.md',
        dir: '/home/ubuntu',
        permissions: '-rw-r--r--',
        owner: 'ubuntu',
        size: '280B',
        content: 'Backup log nằm dưới /var/backups/... Hãy dùng "find / -name *.log" để biết chính xác đường dẫn.',
      },
      {
        path: '/var/backups/secret/backup.log',
        name: 'backup.log',
        dir: '/var/backups/secret',
        permissions: '-rw-r-----',
        owner: 'root',
        size: '6.8K',
        highlightCode: 'BAK_209K',
        content: [
          '[18:00:01] rsync: syncing /etc/ssl -> /var/backups/secret [ok]',
          '[18:05:11] rsync: checksum verified 1244 files',
          '[18:15:09] snapshot_ok :: temp_id=0021',
          '[18:18:55] [VAULT_SEAL] BACKUP_RECOVERY_TOKEN=[BAK_209K] :: status=READY',
          '[18:19:00] backup daemon finished in 0.84s.',
        ].join('\n'),
      },
    ],
    processes: [
      { pid: 144, user: 'root', cpu: '0.5', mem: '0.9', command: '/usr/sbin/rsnapshot', isThreat: false, killed: false, traceBoostPerSec: 0 },
    ],
    ports: [],
    bridges: [],
    lessonTips: [
      {
        cmd: 'find / -name *.log',
        syntax: 'find <nơi_tìm> -name <mẫu>',
        meaning: 'Quét từ thư mục gốc / để tìm tất cả tệp có đuôi .log.',
        whyUse: 'Rất hữu ích khi bạn quên file cấu hình nginx hay log lỗi nằm ở thư mục nào.',
        parts: [
          { token: 'find /', explain: 'tìm bắt đầu từ thư mục gốc /' },
          { token: '-name', explain: 'lọc theo tên tệp' },
          { token: '*.log', explain: 'mẫu tên bất kỳ kết thúc bằng .log' },
        ],
      },
      {
        cmd: 'cd /var/backups/secret',
        syntax: 'cd <đường_dẫn>',
        meaning: 'Change directory — đi vào thư mục đích để thao tác gọn hơn.',
        parts: [
          { token: 'cd', explain: 'chuyển thư mục làm việc hiện tại' },
          { token: '/var/backups/secret', explain: 'đường dẫn thư mục vừa tìm được' },
        ],
      },
      {
        cmd: 'tail -n 3 backup.log',
        syntax: 'tail -n <số_dòng> <file>',
        meaning: 'Chỉ hiển thị 3 dòng cuối cùng (mới nhất) của tệp backup.log.',
        parts: [
          { token: 'tail', explain: 'đọc phần đuôi (cuối) của tệp' },
          { token: '-n 3', explain: 'giới hạn đúng 3 dòng cuối' },
          { token: 'backup.log', explain: 'tệp log cần xem' },
        ],
      },
    ],
    quickCommands: ['find / -name *.log', 'cd /var/backups/secret', 'tail -n 3 backup.log', 'verify BAK_209K'],
  },

  // === 2. BASH SCRIPTING ===
  {
    id: 3,
    domainId: 2,
    codeName: 'INC-03-CHMOD-EXEC',
    title: 'Bài 03 · Cấp Quyền Thực Thi Cho File Script (.sh)',
    subtitle: 'Bash Scripting: ls -l, chmod +x & ./script.sh',
    briefing:
      'Bạn vừa tải script khôi phục "decrypt.sh" về máy nhưng khi chạy "./decrypt.sh" lại bị báo "Permission denied" (thiếu quyền chạy). Hãy kiểm tra quyền bằng "ls -l", cấp quyền thực thi bằng "chmod +x" rồi chạy lại script.',
    workContext:
      'Tệp .sh tải từ internet hoặc mới tạo chưa có cờ thực thi (x). Trên Linux bạn phải tự bật cờ +x thì mới chạy trực tiếp được.',
    beginnerSteps: [
      '1. Gõ "ls -l" để thấy cột quyền là -rw-r--r-- (chưa có chữ x).',
      '2. Gõ "chmod +x decrypt.sh" để bật quyền chạy (x = execute) cho tệp.',
      '3. Gõ "./decrypt.sh" để chạy script, lấy mã đầu ra và xác nhận bằng "verify <MÃ>".',
    ],
    ubuntuTopic: 'Phân quyền thực thi script (ls -l, chmod +x, ./script.sh)',
    productionLesson:
      'Khi gặp lỗi "Permission denied" lúc chạy file .sh, hãy kiểm tra "ls -l" và dùng "chmod +x <tên_file>". Tránh thói quen nguy hiểm gõ "chmod 777" lên toàn bộ thư mục server.',
    baseTracePerSec: 0.24,
    initialCwd: '/home/ubuntu/scripts',
    targetToken: 'HEX_9X3',
    requireTokenVerify: true,
    requireExecFile: '/home/ubuntu/scripts/decrypt.sh',
    files: [
      {
        path: '/home/ubuntu/scripts/decrypt.sh',
        name: 'decrypt.sh',
        dir: '/home/ubuntu/scripts',
        permissions: '-rw-r--r--',
        owner: 'ubuntu',
        size: '1.2K',
        executable: false,
        requiresExecToReveal: true,
        highlightCode: 'HEX_9X3',
        content: '#!/bin/bash\n# Hãy chạy "chmod +x decrypt.sh" trước khi gõ "./decrypt.sh"',
        execOutput: '>>> BASH AUTOMATION OK\n[DECRYPTED_KEY] => TOKEN=[HEX_9X3]',
      },
    ],
    processes: [
      { pid: 330, user: 'root', cpu: '0.9', mem: '1.4', command: '/usr/sbin/auditd', isThreat: false, killed: false, traceBoostPerSec: 0 },
    ],
    ports: [],
    bridges: [],
    lessonTips: [
      {
        cmd: 'ls -l',
        syntax: 'ls -l',
        meaning: 'Xem cột phân quyền (-rw-r--r--) để kiểm tra xem đã có chữ x (quyền chạy) chưa.',
        parts: [
          { token: 'ls -l', explain: 'r = đọc (read), w = ghi (write), x = chạy (execute)' },
        ],
      },
      {
        cmd: 'chmod +x decrypt.sh',
        syntax: 'chmod +x <tên_script>',
        meaning: 'Bật cờ thực thi (+x) an toàn cho tệp decrypt.sh.',
        whyUse: 'Cấp đúng quyền chạy cho script triển khai/sao lưu mà không làm hở quyền sửa file.',
        parts: [
          { token: 'chmod', explain: 'change mode: thay đổi quyền truy cập tệp' },
          { token: '+x', explain: 'thêm quyền thực thi (executable)' },
          { token: 'decrypt.sh', explain: 'tên file Bash script' },
        ],
      },
      {
        cmd: './decrypt.sh',
        syntax: './<tên_script>',
        meaning: 'Dấu "./" báo Linux chạy tệp ngay tại thư mục hiện tại.',
        parts: [
          { token: './', explain: 'thư mục hiện tại (tránh nhầm với lệnh hệ thống)' },
          { token: 'decrypt.sh', explain: 'script cần thực thi' },
        ],
      },
    ],
    quickCommands: ['ls -l', 'chmod +x decrypt.sh', './decrypt.sh', 'verify HEX_9X3'],
  },
  {
    id: 4,
    domainId: 2,
    codeName: 'INC-04-ENV-PIPE',
    title: 'Bài 04 · Đọc Biến Môi Trường & Dùng Pipe (|)',
    subtitle: 'Bash Scripting: env | grep, export & kill -9',
    briefing:
      'Một tiến trình kiểm tra môi trường (PID 577) đang chiếm CPU và có biến môi trường chứa mã TOKEN. Hãy dùng dấu nối "|" (pipe) để lọc biến TOKEN, bật chế độ an toàn export SAFE_MODE=1, dừng PID 577 và xác nhận mã.',
    workContext:
      'Ứng dụng Backend (Node/Python/Docker) đọc cấu hình qua biến môi trường (env). Dấu "|" chuyển kết quả lệnh trước thành đầu vào lệnh sau.',
    beginnerSteps: [
      '1. Gõ "env | grep TOKEN" để lọc đúng dòng chứa từ TOKEN trong hàng loạt biến hệ thống.',
      '2. Gõ "export SAFE_MODE=1" để đặt biến môi trường an toàn.',
      '3. Gõ "kill -9 577" để tắt tiến trình đang chiếm CPU, rồi gõ "verify <MÃ>".',
    ],
    ubuntuTopic: 'Đọc/đặt biến môi trường (env, export) & nối lệnh bằng Pipe (|)',
    productionLesson:
      'Kết hợp "env | grep" giúp kiểm tra nhanh biến cấu hình đang chạy của app. Khi đi làm thực tế, nhớ bảo mật file .env và không in khóa bí mật ra log công khai.',
    baseTracePerSec: 0.24,
    initialCwd: '/home/ubuntu',
    targetToken: 'ENV_308R',
    requireTokenVerify: true,
    requireSafeEnvVar: 'SAFE_MODE=1',
    envVars: {
      SHELL: '/bin/bash',
      USER: 'ubuntu',
      VAULT_SECRET_TOKEN: 'ENV_308R',
      SAFE_MODE: '0',
    },
    files: [
      {
        path: '/home/ubuntu/.bashrc',
        name: '.bashrc',
        dir: '/home/ubuntu',
        permissions: '-rw-r--r--',
        owner: 'ubuntu',
        size: '840B',
        hidden: true,
        content: '# Cấu hình Shell. Gõ "env | grep TOKEN" để lọc biến môi trường.',
      },
    ],
    processes: [
      { pid: 577, user: 'secops', cpu: '38.4', mem: '3.0', command: '/usr/bin/env-auditor', isThreat: true, killed: false, traceBoostPerSec: 0.22 },
    ],
    ports: [],
    bridges: [],
    lessonTips: [
      {
        cmd: 'env | grep TOKEN',
        syntax: 'env | grep <từ_khóa>',
        meaning: 'Lấy toàn bộ biến môi trường (env) rồi nối qua ống "|" để lọc chữ TOKEN.',
        whyUse: 'Rất thường dùng để kiểm tra xem biến PORT, NODE_ENV hay DB_HOST đã nạp đúng chưa.',
        parts: [
          { token: 'env', explain: 'in toàn bộ biến môi trường hiện tại' },
          { token: '|', explain: 'pipe: chuyển kết quả vế trái sang vế phải xử lý tiếp' },
          { token: 'grep TOKEN', explain: 'giữ lại dòng có chữ TOKEN' },
        ],
      },
      {
        cmd: 'export SAFE_MODE=1',
        syntax: 'export TÊN=GIÁ_TRỊ',
        meaning: 'Gán giá trị mới cho biến môi trường SAFE_MODE.',
        parts: [
          { token: 'export', explain: 'đặt biến để các chương trình con cũng đọc được' },
          { token: 'SAFE_MODE=1', explain: 'tên biến và giá trị (không có dấu cách quanh dấu =)' },
        ],
      },
      {
        cmd: 'kill -9 577',
        syntax: 'kill -9 <PID>',
        meaning: 'Dừng tiến trình có mã số PID 577 đang chạy lỗi.',
        parts: [
          { token: 'kill -9', explain: 'gửi tín hiệu ép dừng ngay (SIGKILL)' },
          { token: '577', explain: 'mã số tiến trình (PID) lấy từ ps aux' },
        ],
      },
    ],
    quickCommands: ['env | grep TOKEN', 'export SAFE_MODE=1', 'kill -9 577', 'verify ENV_308R'],
  },

  // === 3. SYSTEM ADMINISTRATION ===
  {
    id: 5,
    domainId: 3,
    codeName: 'INC-05-DISK-CPU',
    title: 'Bài 05 · Server Đầy 99% Đĩa & Treo CPU',
    subtitle: 'SysAdmin: ps aux, kill -9, df -h, du -sh & rm',
    briefing:
      'Máy chủ báo động đỏ: ổ đĩa / đầy 99% khiến database không ghi được dữ liệu, còn tiến trình PID 404 ăn tới 74.5% CPU! Hãy soi tiến trình bằng "ps aux", kiểm tra đĩa với "df -h" và "du -sh", tắt PID 404 rồi xóa file rác khổng lồ.',
    workContext:
      'Đây là sự cố kinh điển nhất khi vận hành server: log phình đầy 100% ổ đĩa làm sập web/database. Cần giải phóng đĩa theo đúng thứ tự an toàn.',
    beginnerSteps: [
      '1. Gõ "ps aux" để xem tiến trình nào ngốn %CPU cao (thấy PID 404) và "df -h" để xem % đầy đĩa.',
      '2. Gõ "du -sh" để biết chính xác file nào chiếm 48.2G dung lượng.',
      '3. Tắt tiến trình đang ghi file bằng "kill -9 404", sau đó xóa file rác "rm malware_bomb.tmp".',
    ],
    ubuntuTopic: 'Tìm tiến trình treo (ps aux, kill) & xử lý đầy ổ đĩa (df -h, du -sh, rm)',
    productionLesson:
      'Trên Linux, nếu bạn xóa (rm) file khi tiến trình vẫn đang mở nó, dung lượng đĩa vẫn chưa được trả về! Quy trình chuẩn luôn là: kiểm tra "df -h" -> tìm file lớn "du -sh" -> dừng tiến trình giữ file -> "rm" dọn sạch.',
    baseTracePerSec: 0.2,
    initialCwd: '/tmp',
    targetToken: 'SYS_404Z',
    requireTokenVerify: false,
    requireJunkClean: true,
    diskUsagePct: 99,
    files: [
      {
        path: '/tmp/malware_bomb.tmp',
        name: 'malware_bomb.tmp',
        dir: '/tmp',
        permissions: '-rw-rw-rw-',
        owner: 'secops',
        size: '48.2G',
        isJunkBomb: true,
        content: 'Tệp dump rác 48.2GB đang chiếm cạn phân vùng /!',
      },
      {
        path: '/tmp/syslog.vault',
        name: 'syslog.vault',
        dir: '/tmp',
        permissions: '-rw-r--r--',
        owner: 'root',
        size: '1.1K',
        highlightCode: 'SYS_404Z',
        content: 'Nov 19 systemd-journald: disk space critical on /tmp :: TOKEN=[SYS_404Z]',
      },
    ],
    processes: [
      { pid: 404, user: 'secops', cpu: '74.5', mem: '9.2', command: '/usr/bin/trace-watchdog', isThreat: true, killed: false, traceBoostPerSec: 0.28 },
    ],
    ports: [],
    bridges: [],
    lessonTips: [
      {
        cmd: 'ps aux',
        syntax: 'ps aux',
        meaning: 'Xem tất cả tiến trình đang chạy để tìm PID chiếm %CPU cao bất thường.',
        parts: [
          { token: 'ps', explain: 'process status: xem tiến trình' },
          { token: 'aux', explain: 'a=mọi user, u=hiện %CPU/%RAM, x=cả dịch vụ nền' },
        ],
      },
      {
        cmd: 'df -h',
        syntax: 'df -h',
        meaning: 'Disk Free: kiểm tra tổng quan % dung lượng đã dùng trên các ổ đĩa.',
        parts: [
          { token: 'df', explain: 'disk free: dung lượng phân vùng đĩa' },
          { token: '-h', explain: 'human-readable: hiện đơn vị GB/MB dễ đọc' },
        ],
      },
      {
        cmd: 'du -sh',
        syntax: 'du -sh',
        meaning: 'Disk Usage: đo dung lượng thực tế để chỉ mặt file nào đang phình to.',
        parts: [
          { token: 'du', explain: 'disk usage: dung lượng từng file/thư mục' },
          { token: '-s', explain: 'summary: tổng hợp ngắn gọn' },
          { token: '-h', explain: 'hiện đơn vị GB/MB dễ đọc' },
        ],
      },
      {
        cmd: 'kill -9 404 && rm malware_bomb.tmp',
        syntax: 'kill -9 <PID> && rm <tệp_rác>',
        meaning: 'Dừng tiến trình đang ghi rác rồi mới xóa file để giải phóng 48.2GB.',
        parts: [
          { token: '&&', explain: 'nếu lệnh trước thành công mới chạy lệnh sau' },
          { token: 'rm', explain: 'remove: xóa vĩnh viễn tệp rác' },
        ],
      },
    ],
    quickCommands: ['ps aux', 'df -h', 'du -sh', 'kill -9 404', 'rm malware_bomb.tmp'],
  },
  {
    id: 6,
    domainId: 3,
    codeName: 'INC-06-SYSTEMD-CRON',
    title: 'Bài 06 · Gỡ Kẹt Dịch Vụ Systemd & Kiểm Tra Cron',
    subtitle: 'SysAdmin: crontab -l, systemctl status/restart',
    briefing:
      'Dịch vụ "nginx-shield" đang bị treo nên bấm restart không được! Hãy xem lịch chạy ngầm với "crontab -l", kiểm tra trạng thái dịch vụ bằng "systemctl status nginx-shield", dừng tiến trình khóa PID 709 rồi khởi động lại service.',
    workContext:
      'Mỗi khi web hoặc database trên Ubuntu ngừng hoạt động, công cụ bạn dùng hàng ngày là "systemctl" để xem trạng thái và "crontab -l" để kiểm tra tác vụ hẹn giờ.',
    beginnerSteps: [
      '1. Gõ "crontab -l" và "systemctl status nginx-shield" để tìm nguyên nhân dịch vụ bị khóa (PID 709).',
      '2. Gõ "kill -9 709" để gỡ tiến trình đang gây kẹt.',
      '3. Gõ "systemctl restart nginx-shield" để khởi động lại dịch vụ sạch sẽ.',
    ],
    ubuntuTopic: 'Quản lý dịch vụ nền Systemd (systemctl) & tác vụ hẹn giờ (crontab)',
    productionLesson:
      'Khi "systemctl restart" thất bại, đừng vội reboot cả máy chủ! Hãy chạy "systemctl status <tên>" và "ps aux" để tìm tiến trình con đang giữ khóa rồi xử lý gọn.',
    baseTracePerSec: 0.25,
    initialCwd: '/etc/systemd',
    targetToken: 'SVC_61M',
    requireTokenVerify: false,
    requireServiceRestart: 'nginx-shield',
    crontabLines: [
      '*/1 * * * * /usr/local/bin/deadlock-trigger --pid=709',
      '# Phát hiện lịch cron tạo tiến trình khóa PID 709!',
    ],
    files: [
      {
        path: '/etc/systemd/journal.err',
        name: 'journal.err',
        dir: '/etc/systemd',
        permissions: '-rw-r--r--',
        owner: 'root',
        size: '1.9K',
        highlightCode: 'SVC_61M',
        content: 'systemd[1]: nginx-shield.service locked by PID 709. Token=[SVC_61M] after restart.',
      },
    ],
    processes: [
      { pid: 709, user: 'root', cpu: '89.2', mem: '12.4', command: 'nginx-shield --deadlock-beacon', isThreat: true, killed: false, traceBoostPerSec: 0.25 },
    ],
    ports: [],
    bridges: [],
    lessonTips: [
      {
        cmd: 'crontab -l',
        syntax: 'crontab -l',
        meaning: 'List lịch các tác vụ tự động chạy định kỳ trên máy chủ.',
        parts: [
          { token: 'crontab', explain: 'cron table: bảng hẹn giờ tác vụ nền' },
          { token: '-l', explain: 'list: xem danh sách lịch đang cài' },
        ],
      },
      {
        cmd: 'systemctl status nginx-shield',
        syntax: 'systemctl status <tên_dịch_vụ>',
        meaning: 'Xem dịch vụ đang chạy (active), tắt hay bị lỗi (failed) và PID nào giữ nó.',
        parts: [
          { token: 'systemctl', explain: 'trình quản lý dịch vụ chuẩn của Ubuntu' },
          { token: 'status', explain: 'xem trạng thái và log ngắn của dịch vụ' },
        ],
      },
      {
        cmd: 'kill -9 709 && systemctl restart nginx-shield',
        syntax: 'kill -9 <PID> && systemctl restart <tên>',
        meaning: 'Tắt tiến trình kẹt trước, sau đó khởi động lại dịch vụ nginx-shield.',
        parts: [
          { token: 'restart', explain: 'tắt hẳn rồi bật lại dịch vụ' },
        ],
      },
    ],
    quickCommands: ['crontab -l', 'systemctl status nginx-shield', 'kill -9 709', 'systemctl restart nginx-shield'],
  },

  // === 4. NETWORKING ===
  {
    id: 7,
    domainId: 4,
    codeName: 'INC-07-SOCKET-NAT',
    title: 'Bài 07 · Kiểm Tra Cổng Mạng & Mở Tường Lửa',
    subtitle: 'Networking: ss -tulpn, ufw allow & Thông Tuyến',
    briefing:
      'Người dùng không truy cập được web vì cổng HTTP :80 đang bị tường lửa chặn kết nối tới kênh HTTPS :443! Hãy kiểm tra các cổng đang lắng nghe bằng "ss -tulpn", mở cổng 80 bằng "ufw allow 80" (hoặc "bypass -p 80") rồi nối mạch :80 và :443.',
    workContext:
      'Khi web chạy trên server nhưng trình duyệt bên ngoài vào không được, 90% do ứng dụng chưa lắng nghe đúng cổng hoặc tường lửa UFW chưa mở cổng đó.',
    beginnerSteps: [
      '1. Gõ "ss -tulpn" để xem cổng nào đang mở và cổng 80 đang bị trạng thái VULN/chặn.',
      '2. Gõ "ufw allow 80" (hoặc "bypass -p 80") để cho phép lưu lượng đi qua cổng 80.',
      '3. Gõ "link 80" rồi "link 443" (hoặc bấm trực tiếp vào 2 nút nối ở bảng bên phải) để hoàn tất thông tuyến.',
    ],
    ubuntuTopic: 'Kiểm tra cổng mạng (ss -tulpn) & mở cổng dịch vụ web (ufw allow)',
    productionLesson:
      'Trên Ubuntu 24.04, lệnh "ss -tulpn" thay thế netstat cũ để soi cực nhanh tiến trình nào đang chiếm cổng TCP/UDP nào, kết hợp "ufw allow <port>/tcp" để mở đúng cổng cần thiết.',
    baseTracePerSec: 0.24,
    initialCwd: '/etc/net',
    targetToken: 'PORT_80X',
    requireTokenVerify: false,
    files: [
      {
        path: '/etc/net/firewall.rules',
        name: 'firewall.rules',
        dir: '/etc/net',
        permissions: '-rw-r--r--',
        owner: 'root',
        size: '880B',
        content: '[NET_CHECK] Mở cổng HTTP :80 (ufw allow 80 hoặc bypass -p 80) rồi nối mạch :80 -> :443.',
      },
    ],
    processes: [],
    ports: [
      { port: 22, proto: 'tcp', service: 'openssh', state: 'LOCKED', bypassed: false, needsBypass: false, note: 'Bảo vệ RSA-4096' },
      { port: 80, proto: 'tcp', service: 'nginx-proxy', state: 'VULN', bypassed: false, needsBypass: true, note: 'Cổng cần mở thông tuyến' },
    ],
    bridges: [
      { id: 'B1', port: 80, label: 'Cổng HTTP :80', connected: false, requiresBypassPort: 80 },
      { id: 'B2', port: 443, label: 'Kênh TLS :443', connected: false },
    ],
    lessonTips: [
      {
        cmd: 'ss -tulpn',
        syntax: 'ss -tulpn',
        meaning: 'Liệt kê toàn bộ cổng TCP/UDP đang lắng nghe trên máy chủ.',
        whyUse: 'Kiểm tra ngay xem Nginx/Node/Postgres đã bật và mở đúng cổng chưa.',
        parts: [
          { token: 'ss', explain: 'socket statistics: thống kê kết nối mạng' },
          { token: '-t -u', explain: 'xem cổng TCP và UDP' },
          { token: '-l -p -n', explain: 'listening, hiện tên process, hiện số cổng (không đổi ra tên)' },
        ],
      },
      {
        cmd: 'ufw allow 80',
        syntax: 'ufw allow 80 (hoặc bypass -p 80)',
        meaning: 'Mở khóa cổng 80 trên tường lửa để traffic web đi qua.',
        parts: [
          { token: 'ufw allow 80', explain: 'luật tường lửa Ubuntu cho phép kết nối vào cổng 80' },
        ],
      },
      {
        cmd: 'link 80 && link 443',
        syntax: 'link 80 && link 443',
        meaning: 'Nối thông tuyến đường truyền từ cổng HTTP :80 sang HTTPS :443.',
        parts: [
          { token: 'link <cổng>', explain: 'kích hoạt cầu kết nối trên sơ đồ mạng' },
        ],
      },
    ],
    quickCommands: ['ss -tulpn', 'ufw allow 80', 'link 80', 'link 443'],
  },
  {
    id: 8,
    domainId: 4,
    codeName: 'INC-08-PROXY-ROUTE',
    title: 'Bài 08 · Kiểm Tra Card Mạng IP & Gỡ Nghẽn Proxy',
    subtitle: 'Networking: ip a, ping, find .key & Tunnel :3128',
    briefing:
      'Đường truyền mạng qua eth0 chậm bất thường do tiến trình nghe lén PID 812 chiếm băng thông và khóa cổng Proxy :3128! Hãy xem IP card mạng bằng "ip a", tìm file khóa cấu hình, dừng PID 812 rồi mở thông cổng :3128 -> :22.',
    workContext:
      'Khi máy chủ mất kết nối nội bộ, bạn cần kiểm tra IP giao diện mạng (ip a), đo ping tới gateway và rà xem có tiến trình lạ chiếm card mạng không.',
    beginnerSteps: [
      '1. Gõ "ip a" để xem địa chỉ IP card mạng eth0 và "find / -name *.key" để tìm file khóa.',
      '2. Gõ "kill -9 812" để ngắt tiến trình nghe lén mạng.',
      '3. Mở cổng :3128 ("ufw allow 3128" hoặc "bypass -p 3128") rồi nối mạch "link 3128" và "link 22".',
    ],
    ubuntuTopic: 'Kiểm tra card mạng (ip a, ping) & mở tuyến cổng Proxy :3128',
    productionLesson:
      'Trên Ubuntu mới, lệnh "ip a" (thay thế ifconfig cũ) cho biết card mạng có đang UP và nhận đúng dải IP LAN/VPC hay không; kết hợp "ping" để xác nhận thông mạch tới gateway.',
    baseTracePerSec: 0.24,
    initialCwd: '/home/ubuntu',
    targetToken: 'SSH_77V',
    requireTokenVerify: false,
    files: [
      {
        path: '/opt/vault/node7.key',
        name: 'node7.key',
        dir: '/opt/vault',
        permissions: '-r--------',
        owner: 'ubuntu',
        size: '512B',
        highlightCode: 'SSH_77V',
        content: 'PORT_OPEN=3128 :: SQUID_TUNNEL :: TOKEN=[SSH_77V]',
      },
    ],
    processes: [
      { pid: 812, user: 'secops', cpu: '52.0', mem: '4.4', command: '/usr/bin/packet-sniffer --eth0', isThreat: true, killed: false, traceBoostPerSec: 0.24 },
    ],
    ports: [
      { port: 3128, proto: 'tcp', service: 'squid-proxy', state: 'VULN', bypassed: false, needsBypass: true, note: 'Proxy Tunnel' },
    ],
    bridges: [
      { id: 'B1', port: 3128, label: 'Proxy :3128', connected: false, requiresBypassPort: 3128 },
      { id: 'B2', port: 22, label: 'SSH :22', connected: false },
    ],
    lessonTips: [
      {
        cmd: 'ip a',
        syntax: 'ip a (hoặc ping 10.42.0.1)',
        meaning: 'Hiển thị các card mạng (eth0) và địa chỉ IP hiện tại của server.',
        parts: [
          { token: 'ip a', explain: 'ip address: xem địa chỉ IPv4/IPv6 và trạng thái UP/DOWN' },
        ],
      },
      {
        cmd: 'kill -9 812',
        syntax: 'kill -9 812',
        meaning: 'Dừng tiến trình đang chiếm băng thông trên card eth0.',
      },
      {
        cmd: 'ufw allow 3128 && link 3128 && link 22',
        syntax: 'ufw allow 3128 && link 3128 && link 22',
        meaning: 'Mở cổng Proxy :3128 (hoặc dùng bypass -p 3128) và nối thông về SSH :22.',
      },
    ],
    quickCommands: ['ip a', 'find / -name *.key', 'kill -9 812', 'ufw allow 3128', 'link 3128', 'link 22'],
  },

  // === 5. DOCKER & CONTAINER ===
  {
    id: 9,
    domainId: 5,
    codeName: 'INC-09-DOCKER-LEAK',
    title: 'Bài 09 · Kiểm Tra Container Docker & Đọc Log',
    subtitle: 'Docker & Container: docker ps & docker logs',
    briefing:
      'Dịch vụ Docker "api-vault" chuyển trạng thái unhealthy! Hãy liệt kê các container đang chạy bằng "docker ps", đọc nhật ký bằng "docker logs api-vault" để tìm mã cảnh báo rồi xác nhận bằng "verify <MÃ>".',
    workContext:
      'Hầu hết ứng dụng hiện đại đều đóng gói bằng Docker. Khi container lỗi, 2 lệnh đầu tiên bạn luôn gõ là "docker ps" và "docker logs <tên>".',
    beginnerSteps: [
      '1. Gõ "docker ps" để xem danh sách container, cổng đang mở và trạng thái (healthy / unhealthy).',
      '2. Gõ "docker logs api-vault" để đọc nhật ký màn hình (stdout) do container in ra.',
      '3. Đọc mã TOKEN trong log rồi gõ "verify <MÃ>".',
    ],
    ubuntuTopic: 'Xem trạng thái & nhật ký Container (docker ps, docker logs)',
    productionLesson:
      'Trong môi trường thật, không bao giờ được in mật khẩu hoặc token bí mật ra "console.log" vì bất kỳ ai xem "docker logs" đều đọc được.',
    baseTracePerSec: 0.24,
    initialCwd: '/srv/docker',
    targetToken: 'DCK_109P',
    requireTokenVerify: true,
    containers: [
      {
        id: 'c8a291f0',
        name: 'api-vault',
        image: 'node:20-alpine',
        status: 'Up 42 mins (unhealthy)',
        ports: '0.0.0.0:3000->3000/tcp',
        restarted: false,
        logs: '[api-vault] WARN: vault_token_leak => TOKEN=[DCK_109P]\n[api-vault] Ready on :3000',
      },
      {
        id: 'f12c88a1',
        name: 'redis-cache',
        image: 'redis:7.2',
        status: 'Up 3 hours (healthy)',
        ports: '6379/tcp',
        restarted: false,
        logs: 'Ready to accept connections tcp',
      },
    ],
    files: [
      {
        path: '/srv/docker/docker-compose.yml',
        name: 'docker-compose.yml',
        dir: '/srv/docker',
        permissions: '-rw-r--r--',
        owner: 'ubuntu',
        size: '620B',
        content: 'services:\n  api-vault:\n    image: node:20-alpine\n    ports: ["3000:3000"]',
      },
    ],
    processes: [],
    ports: [],
    bridges: [],
    lessonTips: [
      {
        cmd: 'docker ps',
        syntax: 'docker ps',
        meaning: 'Xem danh sách container đang chạy, cổng ánh xạ và tình trạng sức khỏe.',
        parts: [
          { token: 'docker ps', explain: 'process status: xem các container đang hoạt động' },
        ],
      },
      {
        cmd: 'docker logs api-vault',
        syntax: 'docker logs <tên_container>',
        meaning: 'In log bên trong container api-vault ra màn hình để tìm lỗi.',
        parts: [
          { token: 'docker logs', explain: 'đọc log stdout/stderr của container' },
          { token: 'api-vault', explain: 'tên container lấy từ cột NAMES của docker ps' },
        ],
      },
      {
        cmd: 'verify DCK_109P',
        syntax: 'verify <MÃ>',
        meaning: 'Xác nhận mã đọc được từ log để hoàn thành bài học.',
      },
    ],
    quickCommands: ['docker ps', 'docker logs api-vault', 'verify DCK_109P'],
  },
  {
    id: 10,
    domainId: 5,
    codeName: 'INC-10-DOCKER-STALL',
    title: 'Bài 10 · Vào Trong Container & Khởi Động Lại',
    subtitle: 'Docker & Container: docker exec, restart & :5000',
    briefing:
      'Container "auth-worker" đang bị treo (stalled) do tiến trình PID 642 ngốn CPU! Hãy kiểm tra file bên trong container bằng "docker exec auth-worker cat /secret.key", tắt PID 642, chạy "docker restart auth-worker" rồi mở cổng :5000.',
    workContext:
      '"docker exec" giống như mở thêm một cửa sổ terminal đi thẳng vào bên trong container đang chạy để kiểm tra file hoặc test kết nối mạng nội bộ.',
    beginnerSteps: [
      '1. Gõ "docker exec auth-worker cat /secret.key" để đọc file cấu hình nằm trong container.',
      '2. Gõ "kill -9 642" để tắt tiến trình bị lặp vô hạn, sau đó "docker restart auth-worker".',
      '3. Mở cổng 5000 ("ufw allow 5000" hoặc "bypass -p 5000") và nối mạch "link 5000".',
    ],
    ubuntuTopic: 'Thao tác trong Container (docker exec, docker restart)',
    productionLesson:
      'Dùng "docker exec" để kiểm tra tệp/biến môi trường bên trong container trước khi chạy "docker restart <tên>" để khôi phục dịch vụ.',
    baseTracePerSec: 0.25,
    initialCwd: '/srv/docker',
    targetToken: 'CNT_55X',
    requireTokenVerify: false,
    requireDockerInspectOrRestart: 'auth-worker',
    containers: [
      {
        id: '9e4b11c2',
        name: 'auth-worker',
        image: 'ubuntu:24.04',
        status: 'Up 9 mins (stalled)',
        ports: '5000/tcp',
        restarted: false,
        logs: 'Waiting for container restart... worker heartbeat stalled.',
      },
    ],
    files: [
      {
        path: '/secret.key',
        name: 'secret.key',
        dir: '/',
        permissions: '-r--------',
        owner: 'root',
        size: '128B',
        highlightCode: 'CNT_55X',
        content: 'CONTAINER_SECRET_TOKEN=[CNT_55X] :: restart auth-worker to unlock port 5000',
      },
    ],
    processes: [
      { pid: 642, user: 'root', cpu: '44.0', mem: '5.1', command: 'containerd-shim --loop', isThreat: true, killed: false, traceBoostPerSec: 0.22 },
    ],
    ports: [
      { port: 5000, proto: 'tcp', service: 'docker-api', state: 'VULN', bypassed: false, needsBypass: true, note: 'Cổng container API' },
    ],
    bridges: [
      { id: 'B1', port: 5000, label: 'Container :5000', connected: false, requiresBypassPort: 5000 },
    ],
    lessonTips: [
      {
        cmd: 'docker exec auth-worker cat /secret.key',
        syntax: 'docker exec <tên> <lệnh>',
        meaning: 'Chạy một lệnh (cat /secret.key) trực tiếp bên trong container.',
        parts: [
          { token: 'docker exec', explain: 'execute: chạy lệnh bên trong container đang sống' },
          { token: 'auth-worker', explain: 'tên container mục tiêu' },
        ],
      },
      {
        cmd: 'kill -9 642 && docker restart auth-worker',
        syntax: 'kill -9 642 && docker restart <tên>',
        meaning: 'Dừng tiến trình lặp rồi khởi động lại container sạch sẽ.',
      },
      {
        cmd: 'ufw allow 5000 && link 5000',
        syntax: 'ufw allow 5000 && link 5000',
        meaning: 'Mở cổng API :5000 (hoặc bypass -p 5000) và nối thông tuyến.',
      },
    ],
    quickCommands: ['docker ps', 'docker exec auth-worker cat /secret.key', 'kill -9 642', 'docker restart auth-worker', 'ufw allow 5000', 'link 5000'],
  },

  // === 6. WEB SERVER & DEPLOYMENT ===
  {
    id: 11,
    domainId: 6,
    codeName: 'INC-11-NGINX-502',
    title: 'Bài 11 · Sửa Lỗi Web 502 & Reload Nginx An Toàn',
    subtitle: 'Web Server: curl -I, nginx -t & systemctl reload nginx',
    briefing:
      'Website đang báo lỗi HTTP 502 Bad Gateway! Hãy kiểm tra phản hồi web bằng "curl -I http://localhost", kiểm thử file cấu hình bằng "nginx -t", nạp lại cấu hình không gián đoạn "systemctl reload nginx" và mở cổng 80.',
    workContext:
      'Mỗi lần chỉnh sửa cấu hình tên miền/SSL trên Nginx, bạn BẮT BUỘC phải chạy "nginx -t" kiểm tra lỗi cú pháp trước khi reload để tránh làm sập toàn bộ website.',
    beginnerSteps: [
      '1. Gõ "curl -I http://localhost" để xác nhận trang web đang trả về mã lỗi 502.',
      '2. Gõ "nginx -t" để test cú pháp file cấu hình, sau đó gõ "systemctl reload nginx".',
      '3. Mở cổng web ("ufw allow 80" hoặc "bypass -p 80") và nối mạch "link 80".',
    ],
    ubuntuTopic: 'Kiểm tra HTTP (curl -I), test Nginx (nginx -t) & reload an toàn',
    productionLesson:
      'Quy tắc vàng khi vận hành Nginx: luôn chạy "nginx -t" trước! Sau đó dùng "systemctl reload nginx" thay vì "restart" để không làm ngắt kết nối của người dùng đang truy cập.',
    baseTracePerSec: 0.25,
    initialCwd: '/etc/nginx/sites-enabled',
    targetToken: 'NGX_808W',
    requireTokenVerify: false,
    requireNginxValidate: true,
    files: [
      {
        path: '/etc/nginx/sites-enabled/app.conf',
        name: 'app.conf',
        dir: '/etc/nginx/sites-enabled',
        permissions: '-rw-r--r--',
        owner: 'root',
        size: '780B',
        highlightCode: 'NGX_808W',
        content: 'server {\n  listen 80;\n  proxy_pass http://127.0.0.1:8080;\n  # DEPLOY_HEADER_KEY=[NGX_808W]\n}',
      },
    ],
    processes: [],
    ports: [
      { port: 80, proto: 'tcp', service: 'nginx-web', state: 'VULN', bypassed: false, needsBypass: true, note: 'Cổng HTTP Public' },
    ],
    bridges: [
      { id: 'B1', port: 80, label: 'Nginx :80', connected: false, requiresBypassPort: 80 },
    ],
    lessonTips: [
      {
        cmd: 'curl -I http://localhost',
        syntax: 'curl -I <url>',
        meaning: 'Gửi yêu cầu HTTP chỉ lấy phần tiêu đề (Header) để xem mã 200 OK hay 502.',
        parts: [
          { token: 'curl', explain: 'công cụ gọi HTTP từ dòng lệnh' },
          { token: '-I', explain: 'chỉ lấy HTTP Header cho gọn nhẹ' },
        ],
      },
      {
        cmd: 'nginx -t',
        syntax: 'nginx -t',
        meaning: 'Test cú pháp file cấu hình Nginx xem có thiếu dấu ; hay ngoặc } không.',
        parts: [
          { token: '-t', explain: 'test configuration: kiểm thử trước khi chạy thật' },
        ],
      },
      {
        cmd: 'systemctl reload nginx',
        syntax: 'systemctl reload nginx',
        meaning: 'Nạp cấu hình mới mượt mà mà không tắt kết nối người dùng hiện tại.',
      },
    ],
    quickCommands: ['curl -I http://localhost', 'nginx -t', 'systemctl reload nginx', 'ufw allow 80', 'link 80'],
  },
  {
    id: 12,
    domainId: 6,
    codeName: 'INC-12-PM2-DEPLOY',
    title: 'Bài 12 · Kéo Bản Vá Git & Khởi Động Lại PM2',
    subtitle: 'Deployment: git pull, pm2 status, kill -9 & pm2 restart',
    briefing:
      'Ứng dụng Node.js cũ (PID 722) bị lỗi tràn bộ nhớ! Hãy kéo code bản vá mới nhất bằng "git pull", kiểm tra tiến trình với "pm2 status", tắt tiến trình cũ PID 722 rồi chạy "pm2 restart app".',
    workContext:
      'Đây là quy trình deploy tay phổ biến trên VPS Node.js: git pull lấy code mới -> kiểm tra pm2 -> restart app để nạp bản build mới.',
    beginnerSteps: [
      '1. Gõ "git pull" để tải mã nguồn hotfix mới về server và "pm2 status" để xem trạng thái app.',
      '2. Gõ "kill -9 722" để tắt tiến trình Node cũ đang rò rỉ bộ nhớ.',
      '3. Gõ "pm2 restart app" để chạy phiên bản mới.',
    ],
    ubuntuTopic: 'Cập nhật mã nguồn (git pull) & quản lý ứng dụng Node.js (pm2)',
    productionLesson:
      'Sau khi "git pull" mã nguồn mới, ứng dụng đang chạy trong RAM vẫn là code cũ cho tới khi bạn chạy "pm2 restart" hoặc "pm2 reload" để nạp lại tiến trình.',
    baseTracePerSec: 0.25,
    initialCwd: '/var/www/app',
    targetToken: 'DEP_99G',
    requireTokenVerify: false,
    requirePm2Restart: true,
    files: [
      {
        path: '/var/www/app/release.env',
        name: 'release.env',
        dir: '/var/www/app',
        permissions: '-rw-r--r--',
        owner: 'ubuntu',
        size: '310B',
        highlightCode: 'DEP_99G',
        content: 'APP_VERSION=v2.4.1\nDEPLOY_VERIFY_TOKEN=[DEP_99G]',
      },
    ],
    processes: [
      { pid: 722, user: 'ubuntu', cpu: '61.2', mem: '7.0', command: 'node old-leaky-build.js', isThreat: true, killed: false, traceBoostPerSec: 0.24 },
    ],
    ports: [],
    bridges: [],
    lessonTips: [
      {
        cmd: 'git pull && pm2 status',
        syntax: 'git pull && pm2 status',
        meaning: 'Tải bản cập nhật code từ Git và xem bảng trạng thái ứng dụng PM2.',
      },
      {
        cmd: 'kill -9 722',
        syntax: 'kill -9 722',
        meaning: 'Ngắt tiến trình Node.js bản cũ đang chiếm CPU/RAM.',
      },
      {
        cmd: 'pm2 restart app',
        syntax: 'pm2 restart <tên_app>',
        meaning: 'Khởi động lại ứng dụng với mã nguồn vừa tải về.',
      },
    ],
    quickCommands: ['git pull', 'pm2 status', 'kill -9 722', 'pm2 restart app'],
  },

  // === 7. LINUX SECURITY ===
  {
    id: 13,
    domainId: 7,
    codeName: 'INC-13-SSH-UFW',
    title: 'Bài 13 · Chặn IP Dò Mật Khẩu SSH & Siết Quyền Key',
    subtitle: 'Linux Security: auth.log, ufw deny & chmod 600',
    briefing:
      'Máy chủ đang bị quét dò mật khẩu SSH (PID 805)! Hãy tìm IP tấn công trong "/var/log/auth.log", chặn IP đó bằng tường lửa "ufw deny from 185.220.101.9", sửa quyền khóa SSH về an toàn "chmod 600 id_rsa" và tắt PID 805.',
    workContext:
      'Mọi máy chủ Linux mở internet đều bị bot quét SSH hàng ngày. Bạn cần biết xem auth.log, chặn IP bằng UFW và đặt đúng quyền 600 cho file khóa riêng tư SSH.',
    beginnerSteps: [
      '1. Gõ "grep Failed /var/log/auth.log" để tìm địa chỉ IP đăng nhập sai liên tiếp.',
      '2. Gõ "ufw deny from 185.220.101.9" để tường lửa chặn mọi kết nối từ IP đó.',
      '3. Gõ "chmod 600 id_rsa" (chỉ chủ sở hữu được đọc/ghi) và "kill -9 805" để hoàn tất.',
    ],
    ubuntuTopic: 'Tường lửa Ubuntu (ufw deny/status) & bảo mật khóa SSH (chmod 600)',
    productionLesson:
      'Nếu file khóa SSH (id_rsa) có quyền quá lỏng lẻo như -rw-rw-rw-, SSH sẽ từ chối dùng để bảo vệ bạn! Chuẩn bắt buộc luôn là "chmod 600 id_rsa" (chỉ chủ nhân được đọc & ghi).',
    baseTracePerSec: 0.25,
    initialCwd: '/home/ubuntu/.ssh',
    targetToken: 'SEC_600S',
    requireTokenVerify: false,
    requireUfwHarden: true,
    requireChmod600: '/home/ubuntu/.ssh/id_rsa',
    ufwRules: [
      '22/tcp                     ALLOW       Anywhere',
      '80,443/tcp                 ALLOW       Anywhere',
    ],
    files: [
      {
        path: '/home/ubuntu/.ssh/id_rsa',
        name: 'id_rsa',
        dir: '/home/ubuntu/.ssh',
        permissions: '-rw-rw-rw-',
        owner: 'ubuntu',
        size: '1.6K',
        content: 'CẢNH BÁO: Quyền -rw-rw-rw- quá mở! Hãy chạy "chmod 600 id_rsa".',
      },
      {
        path: '/var/log/auth.log',
        name: 'auth.log',
        dir: '/var/log',
        permissions: '-rw-r-----',
        owner: 'syslog',
        size: '5.4K',
        highlightCode: 'SEC_600S',
        content: [
          'sshd[2201]: Accepted publickey for ubuntu from 10.0.0.5',
          'sshd[2299]: Failed password for root from 185.220.101.9 :: ALERT_CODE=[SEC_600S]',
          'sshd[2304]: Connection closed by authenticating user root',
        ].join('\n'),
      },
    ],
    processes: [
      { pid: 805, user: 'root', cpu: '68.0', mem: '5.5', command: 'hydra-bruteforce-probe', isThreat: true, killed: false, traceBoostPerSec: 0.25 },
    ],
    ports: [],
    bridges: [],
    lessonTips: [
      {
        cmd: 'grep Failed /var/log/auth.log',
        syntax: 'grep Failed /var/log/auth.log',
        meaning: 'Lọc các lần đăng nhập SSH thất bại để lộ diện IP lạ.',
      },
      {
        cmd: 'ufw deny from 185.220.101.9',
        syntax: 'ufw deny from <IP>',
        meaning: 'Thêm luật tường lửa UFW chặn vĩnh viễn IP đang tấn công.',
        parts: [
          { token: 'ufw', explain: 'Uncomplicated Firewall: tường lửa mặc định của Ubuntu' },
          { token: 'deny from', explain: 'từ chối mọi gói tin xuất phát từ IP này' },
        ],
      },
      {
        cmd: 'chmod 600 id_rsa && kill -9 805',
        syntax: 'chmod 600 id_rsa && kill -9 805',
        meaning: 'Siết quyền file khóa SSH về 600 (chỉ mình bạn đọc/ghi) và dừng PID 805.',
        parts: [
          { token: '600', explain: '6 = chủ sở hữu đọc+ghi (rw-), 00 = người khác không có quyền gì' },
        ],
      },
    ],
    quickCommands: ['ufw status', 'grep Failed /var/log/auth.log', 'ufw deny from 185.220.101.9', 'chmod 600 id_rsa', 'kill -9 805'],
  },
  {
    id: 14,
    domainId: 7,
    codeName: 'INC-14-BASE64-DB',
    title: 'Bài 14 · Giải Mã Chuỗi Base64 & Mở Cổng Database',
    subtitle: 'Linux Security: ls -la, echo ... | base64 -d & :5432',
    briefing:
      'Chuỗi xác thực PostgreSQL bị mã hóa Base64 nằm trong tệp ẩn .cipher! Hãy đọc tệp ẩn, giải mã bằng pipe "echo QjY0XzQ0Qw== | base64 -d", dừng PID 825, mở cổng :5432 -> :22 và xác nhận mã bằng "verify <MÃ>".',
    workContext:
      'Kubernetes Secrets và file cấu hình thường lưu chuỗi ở dạng Base64. Kỹ sư cần biết cách giải mã nhanh ngay trên terminal để kiểm tra cấu hình.',
    beginnerSteps: [
      '1. Gõ "ls -la" và "cat .cipher" để thấy chuỗi Base64.',
      '2. Gõ "echo QjY0XzQ0Qw== | base64 -d" để giải mã ra chữ gốc.',
      '3. Dừng PID 825, mở cổng 5432 ("ufw allow 5432"), nối "link 5432", "link 22" rồi "verify <MÃ>".',
    ],
    ubuntuTopic: 'Giải mã Base64 (| base64 -d) & mở kết nối DB an toàn',
    productionLesson:
      'Base64 chỉ là cách chuyển đổi định dạng văn bản, KHÔNG phải mã hóa mật khẩu an toàn — ai cũng giải mã lại được với "base64 -d". Luôn bảo vệ cổng DB (5432) qua mạng nội bộ hoặc SSH tunnel.',
    baseTracePerSec: 0.25,
    initialCwd: '/etc/postgres',
    targetToken: 'B64_44C',
    requireTokenVerify: true,
    requireBase64Decode: 'QjY0XzQ0Qw==',
    files: [
      {
        path: '/etc/postgres/.cipher',
        name: '.cipher',
        dir: '/etc/postgres',
        permissions: '-rw-------',
        owner: 'postgres',
        size: '340B',
        hidden: true,
        highlightCode: 'QjY0XzQ0Qw==',
        content: 'PAYLOAD_BASE64="QjY0XzQ0Qw=="\nGiải mã bằng lệnh: echo QjY0XzQ0Qw== | base64 -d',
      },
    ],
    processes: [
      { pid: 825, user: 'secops', cpu: '48.1', mem: '4.0', command: '/usr/bin/cipher-watcher', isThreat: true, killed: false, traceBoostPerSec: 0.24 },
    ],
    ports: [
      { port: 5432, proto: 'tcp', service: 'postgresql', state: 'VULN', bypassed: false, needsBypass: true, note: 'Cổng DB mở tunnel' },
    ],
    bridges: [
      { id: 'B1', port: 5432, label: 'Postgres :5432', connected: false, requiresBypassPort: 5432 },
      { id: 'B2', port: 22, label: 'SSH Gateway :22', connected: false },
    ],
    lessonTips: [
      {
        cmd: 'ls -la && cat .cipher',
        syntax: 'ls -la && cat .cipher',
        meaning: 'Xem tệp ẩn chứa chuỗi văn bản đang được mã hóa Base64.',
      },
      {
        cmd: 'echo QjY0XzQ0Qw== | base64 -d',
        syntax: 'echo <chuỗi> | base64 -d',
        meaning: 'Giải mã chuỗi Base64 về dạng chữ đọc được.',
        parts: [
          { token: 'echo', explain: 'in chuỗi ra luồng chuẩn' },
          { token: '| base64 -d', explain: 'chuyển sang lệnh base64 với cờ -d (decode = giải mã)' },
        ],
      },
      {
        cmd: 'kill -9 825 && ufw allow 5432 && link 5432 && link 22 && verify B64_44C',
        syntax: 'kill & ufw allow & link & verify',
        meaning: 'Mở tuyến DB an toàn và xác nhận mã giải được.',
      },
    ],
    quickCommands: ['ls -la', 'cat .cipher', 'echo QjY0XzQ0Qw== | base64 -d', 'kill -9 825', 'ufw allow 5432', 'link 5432', 'link 22', 'verify B64_44C'],
  },

  // === 8. DEVOPS & CLOUD ===
  {
    id: 15,
    domainId: 8,
    codeName: 'INC-15-K8S-OOM',
    title: 'Bài 15 · Xử Lý Pod Lỗi & Mở Rộng Cụm Kubernetes',
    subtitle: 'DevOps & Cloud: kubectl get pods, logs & scale',
    briefing:
      'Pod "edge-api" trên cụm Kubernetes bị sập do thiếu RAM (CrashLoopBackOff)! Hãy chạy "kubectl get pods" để xem trạng thái, đọc "kubectl logs edge-api", tắt tiến trình lặp PID 880 và chạy "kubectl scale --replicas=3" để cân bằng tải.',
    workContext:
      'Trong hệ thống Cloud lớn dùng Kubernetes, "kubectl get pods" và "kubectl logs" là bộ đôi điều tra lỗi hàng ngày của kỹ sư DevOps/SRE.',
    beginnerSteps: [
      '1. Gõ "kubectl get pods" để thấy Pod edge-api bị CrashLoopBackOff.',
      '2. Gõ "kubectl logs edge-api" để đọc nguyên nhân bị lỗi OOMKilled.',
      '3. Gõ "kill -9 880" rồi "kubectl scale --replicas=3" để nhân bản lên 3 Pod chạy ổn định.',
    ],
    ubuntuTopic: 'Vận hành Kubernetes (kubectl get, logs, scale)',
    productionLesson:
      'Khi Pod liên tục khởi động lại (CrashLoopBackOff), hãy luôn chạy "kubectl logs <tên_pod>" tìm lỗi gốc (OOMKilled, panic, sai env) trước khi mở rộng số lượng replicas.',
    baseTracePerSec: 0.25,
    initialCwd: '/home/ubuntu/k8s',
    targetToken: 'K8S_33N',
    requireTokenVerify: false,
    requireK8sScale: true,
    k8sPods: [
      {
        name: 'edge-api',
        ready: '0/1',
        status: 'CrashLoopBackOff',
        restarts: 7,
        logs: '[POD edge-api] OOMKilled :: CLUSTER_RECOVERY_KEY=[K8S_33N] · Scale to >=3 replicas!',
      },
      {
        name: 'ingress-gw',
        ready: '1/1',
        status: 'Running',
        restarts: 0,
        logs: 'Ingress TLS routing nominal.',
      },
    ],
    files: [
      {
        path: '/home/ubuntu/k8s/deploy.yaml',
        name: 'deploy.yaml',
        dir: '/home/ubuntu/k8s',
        permissions: '-rw-r--r--',
        owner: 'ubuntu',
        size: '540B',
        content: 'kind: Deployment\nmetadata:\n  name: edge-api\nspec:\n  replicas: 1',
      },
    ],
    processes: [
      { pid: 880, user: 'kube', cpu: '55.2', mem: '6.3', command: 'kube-probe-loop', isThreat: true, killed: false, traceBoostPerSec: 0.22 },
    ],
    ports: [],
    bridges: [],
    lessonTips: [
      {
        cmd: 'kubectl get pods',
        syntax: 'kubectl get pods',
        meaning: 'Xem danh sách các Pod đang chạy và số lần tự khởi động lại.',
      },
      {
        cmd: 'kubectl logs edge-api',
        syntax: 'kubectl logs <tên_pod>',
        meaning: 'Đọc nhật ký để biết tại sao Pod bị sập.',
      },
      {
        cmd: 'kill -9 880 && kubectl scale --replicas=3',
        syntax: 'kubectl scale --replicas=3',
        meaning: 'Tăng số bản sao lên 3 Pod để chia tải cho hệ thống.',
        parts: [
          { token: 'scale', explain: 'thay đổi số lượng Pod chạy song song' },
          { token: '--replicas=3', explain: 'duy trì 3 bản sao Running cùng lúc' },
        ],
      },
    ],
    quickCommands: ['kubectl get pods', 'kubectl logs edge-api', 'kill -9 880', 'kubectl scale --replicas=3'],
  },
  {
    id: 16,
    domainId: 8,
    codeName: 'INC-16-DR-FAILOVER',
    title: 'Bài 16 · Tổng Hợp Khôi Phục Hệ Thống (Disaster Recovery)',
    subtitle: 'Tổng Hợp 8 Lĩnh Vực Linux → Cloud IaC',
    briefing:
      'Bài tổng ôn cuối khóa! Hãy kết hợp tuần tự mọi kỹ năng vừa học: tắt 2 tiến trình kẹt (PID 901, 909), xóa file khóa đĩa "rm trace_lock.tmp", bật quyền chạy "./override.sh", chạy "terraform apply", mở cổng :22 và nối đủ 3 mạch mạng!',
    workContext:
      'Trong sự cố lớn toàn hệ thống, kỹ sư không hoảng loạn mà xử lý theo lớp: Hạ tầng máy chủ (CPU/Disk) -> Script khôi phục -> Cloud IaC -> Mở luồng mạng.',
    beginnerSteps: [
      '1. Giải phóng CPU & đĩa: "kill -9 901 && kill -9 909 && rm trace_lock.tmp".',
      '2. Cấp quyền & chạy script: "chmod +x override.sh && ./override.sh".',
      '3. Khôi phục Cloud & Mạng: "terraform apply", mở cổng 22 ("ufw allow 22") rồi nối "link 22", "link 443", "link 9000".',
    ],
    ubuntuTopic: 'Tổng hợp xử lý sự cố từ nhân Linux tới Cloud (Terraform)',
    productionLesson:
      'Khi ứng cứu hệ thống lớn, hãy giải tỏa tài nguyên (CPU/Disk) trước, chạy script khôi phục an toàn, đồng bộ lại hạ tầng bằng Code (Terraform) rồi mới mở cổng đón lưu lượng người dùng trở lại.',
    baseTracePerSec: 0.18,
    initialCwd: '/root',
    targetToken: 'ROOT_000',
    requireTokenVerify: false,
    requireExecFile: '/root/override.sh',
    requireJunkClean: true,
    requireTerraformApply: true,
    diskUsagePct: 98,
    files: [
      {
        path: '/root/trace_lock.tmp',
        name: 'trace_lock.tmp',
        dir: '/root',
        permissions: '-rw-rw-rw-',
        owner: 'root',
        size: '64.0G',
        isJunkBomb: true,
        content: 'Tệp khóa 64GB đang làm nghẽn ổ đĩa /root!',
      },
      {
        path: '/root/override.sh',
        name: 'override.sh',
        dir: '/root',
        permissions: '-rw-r--r--',
        owner: 'root',
        size: '2.1K',
        executable: false,
        requiresExecToReveal: true,
        highlightCode: 'ROOT_000',
        content: '#!/bin/bash\n# Khôi phục trạng thái kernel & đồng bộ cụm DR.',
        execOutput: '>>> KERNEL + CLOUD RECOVERY SCRIPT OK! DR_KEY=[ROOT_000]',
      },
    ],
    processes: [
      { pid: 901, user: 'root', cpu: '71.4', mem: '9.8', command: '/sbin/trace-guardian --core', isThreat: true, killed: false, traceBoostPerSec: 0.14 },
      { pid: 909, user: 'root', cpu: '66.0', mem: '7.5', command: '/sbin/trace-beacon --uplink', isThreat: true, killed: false, traceBoostPerSec: 0.14 },
    ],
    ports: [
      { port: 22, proto: 'tcp', service: 'root-ssh', state: 'VULN', bypassed: false, needsBypass: true, note: 'Cổng SSH Root' },
      { port: 443, proto: 'tcp', service: 'cloud-tls', state: 'OPEN', bypassed: false, needsBypass: false, note: 'TLS Ingress' },
      { port: 9000, proto: 'tcp', service: 'k8s-bus', state: 'OPEN', bypassed: false, needsBypass: false, note: 'Cloud Control Bus' },
    ],
    bridges: [
      { id: 'B1', port: 22, label: 'Root SSH :22', connected: false, requiresBypassPort: 22 },
      { id: 'B2', port: 443, label: 'Cloud TLS :443', connected: false },
      { id: 'B3', port: 9000, label: 'Control Bus :9000', connected: false },
    ],
    lessonTips: [
      {
        cmd: 'kill -9 901 && kill -9 909 && rm trace_lock.tmp',
        syntax: 'kill -9 901 && kill -9 909 && rm trace_lock.tmp',
        meaning: 'Giải phóng ngay CPU và 64GB dung lượng đĩa bị khóa.',
      },
      {
        cmd: 'chmod +x override.sh && ./override.sh',
        syntax: 'chmod +x override.sh && ./override.sh',
        meaning: 'Bật quyền thực thi và chạy kịch bản khôi phục hệ thống.',
      },
      {
        cmd: 'terraform apply && ufw allow 22',
        syntax: 'terraform apply && ufw allow 22',
        meaning: 'Đồng bộ lại hạ tầng Cloud bằng Terraform, mở cổng 22 và nối 3 mạch (:22, :443, :9000).',
      },
    ],
    quickCommands: [
      'kill -9 901 && kill -9 909',
      'rm trace_lock.tmp',
      'chmod +x override.sh',
      './override.sh',
      'terraform apply',
      'ufw allow 22',
      'link 22',
      'link 443',
      'link 9000',
    ],
  },

  // === 9. THỰC TẾ ĐI LÀM: APT, TAR, CHOWN, NANO, SSH-KEYGEN, SCP ===
  {
    id: 17,
    domainId: 3,
    codeName: 'INC-17-APT-TAR',
    title: 'Bài 17 · Cài Gói Phần Mềm & Giải Nén Mã Nguồn',
    subtitle: 'Ubuntu Package & Archive: apt update, apt install, mkdir -p & tar -xzvf',
    briefing:
      'Bạn vừa nhận một VPS Ubuntu mới để triển khai bản release! Hãy cập nhật danh sách gói "sudo apt update", cài công cụ "sudo apt install jq", tạo thư mục "/var/www/app" bằng "mkdir -p /var/www/app" rồi giải nén "release-v2.tar.gz" vào thư mục đó.',
    workContext:
      'Khi nhận server mới hoặc deploy bản build đóng gói (.tar.gz), 90% kỹ sư Ubuntu bắt đầu với apt update -> apt install -> mkdir -p -> tar -xzvf.',
    beginnerSteps: [
      '1. Chạy "sudo apt update" để đồng bộ danh sách gói mới nhất từ máy chủ Ubuntu.',
      '2. Cài công cụ "sudo apt install jq" và tạo thư mục đích "mkdir -p /var/www/app".',
      '3. Giải nén gói phát hành bằng "tar -xzvf release-v2.tar.gz -C /var/www/app" rồi kiểm tra với "ls -la /var/www/app".',
    ],
    ubuntuTopic: 'Cài đặt gói phần mềm (apt) & giải nén lưu trữ (.tar.gz)',
    productionLesson:
      'Trên Ubuntu mới tinh, "apt install" thường báo không tìm thấy gói nếu bạn quên chạy "sudo apt update" trước. Cờ "-C" trong lệnh tar giúp bung file thẳng vào đúng thư mục deploy mà không làm bừa bộn thư mục hiện tại.',
    baseTracePerSec: 0.2,
    initialCwd: '/home/ubuntu',
    initialDirectories: ['/home/ubuntu', '/var', '/var/www'],
    initialPackages: ['curl', 'openssh-client', 'nginx'],
    targetToken: 'PKG_701J',
    requireTokenVerify: false,
    requireAptPackages: ['jq'],
    requireDirectories: ['/var/www/app'],
    requireExtractedPaths: ['/var/www/app/server.js'],
    files: [
      {
        path: '/home/ubuntu/DEPLOY_NOTE.txt',
        name: 'DEPLOY_NOTE.txt',
        dir: '/home/ubuntu',
        permissions: '-rw-r--r--',
        owner: 'ubuntu',
        group: 'ubuntu',
        size: '420B',
        content: 'Hướng dẫn triển khai:\n1. Cập nhật apt và cài gói jq\n2. Tạo thư mục /var/www/app\n3. Giải nén release-v2.tar.gz vào /var/www/app',
      },
      {
        path: '/home/ubuntu/release-v2.tar.gz',
        name: 'release-v2.tar.gz',
        dir: '/home/ubuntu',
        permissions: '-rw-r--r--',
        owner: 'ubuntu',
        group: 'ubuntu',
        size: '14.2M',
        highlightCode: 'PKG_701J',
        content: '[Gói lưu trữ Gzipped TAR — Giải nén bằng: tar -xzvf release-v2.tar.gz -C /var/www/app]',
        archiveEntries: [
          {
            name: 'server.js',
            permissions: '-rw-r--r--',
            size: '4.8K',
            content: 'import http from "node:http";\n// Release v2.0.0 ready :: PKG_701J\nhttp.createServer((_, res) => res.end("OK")).listen(3000);',
          },
          {
            name: 'package.json',
            permissions: '-rw-r--r--',
            size: '620B',
            content: '{\n  "name": "prod-web-api",\n  "version": "2.0.0",\n  "main": "server.js"\n}',
          },
        ],
      },
    ],
    processes: [],
    ports: [],
    bridges: [],
    lessonTips: [
      {
        cmd: 'sudo apt update && sudo apt install jq',
        syntax: 'sudo apt update && sudo apt install <tên_gói>',
        meaning: 'Cập nhật chỉ mục kho gói phần mềm Ubuntu rồi cài đặt gói jq.',
        whyUse: 'Đây là cặp lệnh tiêu chuẩn mỗi khi cài công cụ mới (nginx, docker, jq, htop) trên Ubuntu.',
        parts: [
          { token: 'apt update', explain: 'tải danh sách phiên bản gói mới nhất về máy' },
          { token: 'apt install', explain: 'tải và cài đặt phần mềm chỉ định' },
        ],
      },
      {
        cmd: 'mkdir -p /var/www/app',
        syntax: 'mkdir -p <đường_dẫn>',
        meaning: 'Tạo thư mục triển khai /var/www/app.',
        parts: [{ token: '-p', explain: 'tự tạo cả thư mục cha nếu chưa có và không báo lỗi nếu đã tồn tại' }],
      },
      {
        cmd: 'tar -xzvf release-v2.tar.gz -C /var/www/app',
        syntax: 'tar -xzvf <file.tar.gz> -C <thư_mục_đích>',
        meaning: 'Giải nén toàn bộ mã nguồn vào đúng thư mục /var/www/app.',
        parts: [
          { token: '-xzvf', explain: 'x = giải nén (extract), z = gzip (.gz), v = hiện chi tiết, f = tên file' },
          { token: '-C', explain: 'chọn thư mục đích sẽ bung file vào' },
        ],
      },
    ],
    quickCommands: [
      'sudo apt update',
      'sudo apt install jq',
      'mkdir -p /var/www/app',
      'tar -xzvf release-v2.tar.gz -C /var/www/app',
      'ls -la /var/www/app',
    ],
  },
  {
    id: 18,
    domainId: 7,
    codeName: 'INC-18-CHOWN-GROUP',
    title: 'Bài 18 · Sửa Lỗi Phân Quyền Ownership & Group',
    subtitle: 'Linux Ownership: id, ls -la, chown -R & usermod -aG',
    briefing:
      'Web app bị lỗi "Permission denied" khi ghi ảnh vào /var/www/html/uploads vì thư mục thuộc về root, đồng thời tài khoản ubuntu chưa có quyền chạy Docker! Hãy kiểm tra "id", đổi chủ sở hữu bằng "sudo chown -R ubuntu:www-data /var/www/html/uploads" và thêm nhóm docker với "sudo usermod -aG docker ubuntu".',
    workContext:
      'Lỗi "Permission denied" sau khi copy file bằng sudo hoặc mới cài Docker là lỗi số 1 của người mới dùng Ubuntu Server.',
    beginnerSteps: [
      '1. Gõ "id" và "ls -la /var/www/html/uploads" để thấy file đang thuộc root:root và user chưa có nhóm docker.',
      '2. Gõ "sudo chown -R ubuntu:www-data /var/www/html/uploads" để chuyển quyền sở hữu cho ubuntu & nhóm web www-data.',
      '3. Gõ "sudo usermod -aG docker ubuntu" để thêm quyền chạy Docker cho tài khoản ubuntu.',
    ],
    ubuntuTopic: 'Đổi chủ sở hữu (chown -R) & phân nhóm quyền người dùng (usermod -aG)',
    productionLesson:
      'Luôn dùng cả hai cờ "-aG" (append Group) khi chạy "usermod". Nếu quên chữ "-a", lệnh sẽ XÓA sạch các nhóm cũ (như sudo) và khiến tài khoản mất quyền quản trị!',
    baseTracePerSec: 0.2,
    initialCwd: '/var/www/html',
    initialDirectories: ['/var', '/var/www', '/var/www/html', '/var/www/html/uploads'],
    initialUserGroups: ['ubuntu', 'sudo'],
    targetToken: 'OWN_88D',
    requireTokenVerify: false,
    requireOwnership: { path: '/var/www/html/uploads/avatar.png', owner: 'ubuntu', group: 'www-data' },
    requireUserGroup: 'docker',
    files: [
      {
        path: '/var/www/html/uploads/avatar.png',
        name: 'avatar.png',
        dir: '/var/www/html/uploads',
        permissions: '-rw-r--r--',
        owner: 'root',
        group: 'root',
        size: '42.0K',
        content: '[BINARY IMAGE FILE] Hiện thuộc root:root nên tiến trình web không thể ghi đè.',
      },
      {
        path: '/var/log/app-perm.log',
        name: 'app-perm.log',
        dir: '/var/log',
        permissions: '-rw-r-----',
        owner: 'ubuntu',
        group: 'ubuntu',
        size: '1.1K',
        highlightCode: 'OWN_88D',
        content: 'EACCES: permission denied, open "/var/www/html/uploads/avatar.png" (owner=root)\nPERMISSION_ERR: user ubuntu is not in group "docker" :: REF=[OWN_88D]',
      },
    ],
    processes: [],
    ports: [],
    bridges: [],
    lessonTips: [
      {
        cmd: 'id && ls -la /var/www/html/uploads',
        syntax: 'id && ls -la <thư_mục>',
        meaning: 'Kiểm tra các nhóm quyền hiện có của bạn và chủ sở hữu hiện tại của thư mục.',
      },
      {
        cmd: 'sudo chown -R ubuntu:www-data /var/www/html/uploads',
        syntax: 'sudo chown -R <user>:<group> <đường_dẫn>',
        meaning: 'Đổi chủ sở hữu thư mục và mọi tệp bên trong sang ubuntu:www-data.',
        parts: [
          { token: '-R', explain: 'Recursive — áp dụng cho toàn bộ thư mục con và tệp bên trong' },
          { token: 'ubuntu:www-data', explain: 'user sở hữu là ubuntu, nhóm sở hữu là www-data' },
        ],
      },
      {
        cmd: 'sudo usermod -aG docker ubuntu',
        syntax: 'sudo usermod -aG <nhóm> <tài_khoản>',
        meaning: 'Thêm tài khoản ubuntu vào nhóm docker mà vẫn giữ nguyên nhóm sudo cũ.',
        parts: [{ token: '-aG', explain: 'a = append (thêm vào, không ghi đè), G = danh sách nhóm phụ' }],
      },
    ],
    quickCommands: [
      'id',
      'ls -la /var/www/html/uploads',
      'sudo chown -R ubuntu:www-data /var/www/html/uploads',
      'sudo usermod -aG docker ubuntu',
    ],
  },
  {
    id: 19,
    domainId: 6,
    codeName: 'INC-19-NANO-NGINX',
    title: 'Bài 19 · Tự Sửa Cấu Hình Nginx Bằng Trình Soạn Thảo Nano',
    subtitle: 'Real Config Repair: nano app.conf, nginx -t, systemctl reload & curl',
    briefing:
      'File cấu hình /etc/nginx/sites-enabled/app.conf bị lỗi cú pháp và trỏ nhầm cổng upstream 9999 (khiến "nginx -t" báo lỗi và web trả 502)! Hãy mở file bằng "nano app.conf", sửa dòng proxy_pass thành "proxy_pass http://127.0.0.1:3000;" (nhớ dấu chấm phẩy ;), lưu lại, rồi chạy "nginx -t" và "systemctl reload nginx".',
    workContext:
      'Đi làm không bao giờ chỉ đọc log: 70% công việc là tự mở file cấu hình (.conf, .env, .yaml) bằng nano/vim để sửa đúng thông số rồi kiểm thử lại dịch vụ.',
    beginnerSteps: [
      '1. Thử chạy "nginx -t" để thấy dòng báo lỗi thiếu dấu ";" trong app.conf.',
      '2. Gõ "nano app.conf" để mở trình soạn thảo ngay trên terminal, sửa "9999" thành "3000;" rồi bấm Lưu (Ctrl+O) & Thoát (Ctrl+X).',
      '3. Chạy lại "nginx -t", sau đó "systemctl reload nginx" và kiểm tra "curl -I http://localhost" ra 200 OK.',
    ],
    ubuntuTopic: 'Chỉnh sửa file cấu hình bằng nano & kiểm tra cú pháp dịch vụ thực tế',
    productionLesson:
      'Trong Nginx, mỗi dòng chỉ thị bắt buộc kết thúc bằng dấu chấm phẩy ";". Luôn kiểm chứng lại bằng "nginx -t" trước khi "systemctl reload nginx" để không làm sập trang web đang chạy.',
    baseTracePerSec: 0.18,
    initialCwd: '/etc/nginx/sites-enabled',
    initialDirectories: ['/etc', '/etc/nginx', '/etc/nginx/sites-enabled'],
    validateNginxConfigPath: '/etc/nginx/sites-enabled/app.conf',
    targetToken: 'CFG_3000',
    requireTokenVerify: false,
    requireFileEdits: {
      path: '/etc/nginx/sites-enabled/app.conf',
      mustContain: ['127.0.0.1:3000;'],
      mustNotContain: ['9999'],
      label: 'Mở nano app.conf và sửa proxy_pass thành http://127.0.0.1:3000;',
    },
    requireNginxValidate: true,
    files: [
      {
        path: '/etc/nginx/sites-enabled/app.conf',
        name: 'app.conf',
        dir: '/etc/nginx/sites-enabled',
        permissions: '-rw-r--r--',
        owner: 'root',
        group: 'root',
        size: '268B',
        highlightCode: 'CFG_3000',
        content: [
          'server {',
          '    listen 80;',
          '    server_name prod.example.com;',
          '',
          '    location / {',
          '        proxy_pass http://127.0.0.1:9999',
          '        proxy_set_header Host $host;',
          '    }',
          '}',
        ].join('\n'),
      },
      {
        path: '/etc/nginx/README_PORT.txt',
        name: 'README_PORT.txt',
        dir: '/etc/nginx/sites-enabled',
        permissions: '-rw-r--r--',
        owner: 'ubuntu',
        group: 'ubuntu',
        size: '140B',
        content: 'App Node.js thực tế đang lắng nghe tại 127.0.0.1:3000 (không phải 9999).',
      },
    ],
    processes: [],
    ports: [
      { port: 80, proto: 'tcp', service: 'nginx-http', state: 'OPEN', bypassed: true, needsBypass: false, note: 'Cổng HTTP 80 đang mở' },
    ],
    bridges: [],
    lessonTips: [
      {
        cmd: 'nginx -t',
        syntax: 'nginx -t',
        meaning: 'Kiểm tra cú pháp thực tế của app.conf để phát hiện dòng thiếu dấu ";".',
      },
      {
        cmd: 'nano app.conf',
        syntax: 'nano <tên_file>',
        meaning: 'Mở trình soạn thảo văn bản để sửa "http://127.0.0.1:9999" thành "http://127.0.0.1:3000;".',
        whyUse: 'nano rất trực quan cho người mới: gõ sửa trực tiếp, Ctrl+O để Lưu, Ctrl+X để Thoát.',
      },
      {
        cmd: 'systemctl reload nginx && curl -I http://localhost',
        syntax: 'systemctl reload nginx && curl -I http://localhost',
        meaning: 'Nạp cấu hình mới và xác nhận HTTP/1.1 200 OK.',
      },
    ],
    quickCommands: [
      'nginx -t',
      'nano app.conf',
      'cat app.conf',
      'systemctl reload nginx',
      'curl -I http://localhost',
    ],
  },
  {
    id: 20,
    domainId: 7,
    codeName: 'INC-20-SSH-SCP-OPS',
    title: 'Bài 20 · Tạo Khóa SSH, Siết Key & Truyền Tệp SCP',
    subtitle: 'Remote Ops: ssh-keygen, chmod 600, scp & journalctl -u',
    briefing:
      'Bước cuối tốt nghiệp thực hành Ubuntu! Hãy tạo cặp khóa SSH mới "ssh-keygen -t ed25519", siết quyền file khóa riêng tư "chmod 600 ~/.ssh/bastion.pem", truyền tệp "scp deploy.env ubuntu@10.42.0.50:/srv/app/.env" rồi xem log dịch vụ bằng "journalctl -u web-api".',
    workContext:
      'Kỹ sư thực tế dùng ssh-keygen tạo khóa kết nối server không cần mật khẩu, bảo vệ khóa bằng chmod 600, truyền cấu hình bằng scp và soi lỗi dịch vụ qua journalctl.',
    beginnerSteps: [
      '1. Chạy "ssh-keygen -t ed25519" để tạo cặp khóa ~/.ssh/id_ed25519 & id_ed25519.pub.',
      '2. Chạy "chmod 600 ~/.ssh/bastion.pem" (nếu bỏ qua bước này, scp sẽ từ chối khóa quá lỏng lẻo!).',
      '3. Chạy "scp deploy.env ubuntu@10.42.0.50:/srv/app/.env" và "journalctl -u web-api" để hoàn tất toàn khóa.',
    ],
    ubuntuTopic: 'Quản lý khóa SSH (ssh-keygen, chmod 600), truyền tệp (scp) & log systemd (journalctl)',
    productionLesson:
      'OpenSSH từ chối sử dụng khóa riêng tư (.pem hoặc id_rsa) nếu người dùng khác trên cùng máy có thể đọc nó. Luôn đặt quyền "chmod 600" cho file khóa và dùng "journalctl -u <service>" khi cần xem log dịch vụ systemd.',
    baseTracePerSec: 0.18,
    initialCwd: '/home/ubuntu',
    initialDirectories: ['/home/ubuntu', '/home/ubuntu/.ssh', '/srv', '/srv/app', '/var', '/var/log'],
    targetToken: 'OPS_999Z',
    requireTokenVerify: false,
    requireSshKeygen: true,
    requireChmod600: '/home/ubuntu/.ssh/bastion.pem',
    requireScpTransferred: true,
    requireJournalctlInspect: 'web-api',
    files: [
      {
        path: '/home/ubuntu/deploy.env',
        name: 'deploy.env',
        dir: '/home/ubuntu',
        permissions: '-rw-r--r--',
        owner: 'ubuntu',
        group: 'ubuntu',
        size: '190B',
        content: 'PORT=3000\nNODE_ENV=production\nAPI_CLUSTER_TAG=OPS_999Z',
      },
      {
        path: '/home/ubuntu/.ssh/bastion.pem',
        name: 'bastion.pem',
        dir: '/home/ubuntu/.ssh',
        permissions: '-rw-r--r--',
        owner: 'ubuntu',
        group: 'ubuntu',
        size: '1.7K',
        content: '-----BEGIN OPENSSH PRIVATE KEY-----\nCảnh báo: Quyền -rw-r--r-- quá lỏng! Chạy chmod 600 ~/.ssh/bastion.pem trước khi scp.',
      },
      {
        path: '/var/log/web-api.log',
        name: 'web-api.log',
        dir: '/var/log',
        permissions: '-rw-r-----',
        owner: 'syslog',
        group: 'adm',
        size: '840B',
        highlightCode: 'OPS_999Z',
        content: '[systemd] Started web-api.service — Listening on :3000 · ENV loaded from /srv/app/.env [OPS_999Z]',
      },
    ],
    processes: [],
    ports: [],
    bridges: [],
    lessonTips: [
      {
        cmd: 'ssh-keygen -t ed25519',
        syntax: 'ssh-keygen -t ed25519',
        meaning: 'Tạo cặp khóa SSH hiện đại Ed25519 trong thư mục ~/.ssh/.',
        parts: [{ token: '-t ed25519', explain: 'chọn thuật toán khóa Ed25519 nhanh và an toàn hơn RSA cũ' }],
      },
      {
        cmd: 'chmod 600 ~/.ssh/bastion.pem',
        syntax: 'chmod 600 ~/.ssh/bastion.pem',
        meaning: 'Siết quyền đọc/ghi file khóa để OpenSSH cho phép sử dụng.',
      },
      {
        cmd: 'scp deploy.env ubuntu@10.42.0.50:/srv/app/.env',
        syntax: 'scp <tệp_nguồn> <user@host:đích>',
        meaning: 'Sao chép bảo mật file deploy.env lên máy chủ đích qua SSH.',
      },
      {
        cmd: 'journalctl -u web-api',
        syntax: 'journalctl -u <tên_service>',
        meaning: 'Xem nhật ký systemd của dịch vụ web-api.',
        parts: [{ token: '-u', explain: 'Unit — lọc log riêng cho service chỉ định' }],
      },
    ],
    quickCommands: [
      'ssh-keygen -t ed25519',
      'chmod 600 ~/.ssh/bastion.pem',
      'scp deploy.env ubuntu@10.42.0.50:/srv/app/.env',
      'journalctl -u web-api',
    ],
  },
];

let logSeq = 1;
function nextLogId(): string {
  logSeq += 1;
  return `log-${logSeq}`;
}

export function normalizeVfsPath(cwd: string, rawDest: string): string {
  const dest = rawDest.trim();
  if (!dest || dest === '~') return '/home/ubuntu';
  const joined = dest.startsWith('~/')
    ? `/home/ubuntu/${dest.slice(2)}`
    : dest.startsWith('/')
      ? dest
      : `${cwd === '/' ? '' : cwd}/${dest}`;
  const segments: string[] = [];
  for (const part of joined.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      segments.pop();
    } else {
      segments.push(part);
    }
  }
  return segments.length === 0 ? '/' : `/${segments.join('/')}`;
}

export function getSubdirectoriesInCwd(
  files: readonly VirtualFile[],
  dir: string,
  directories: readonly string[] = []
): string[] {
  const prefix = dir === '/' ? '/' : `${dir}/`;
  const subdirs = new Set<string>();
  for (const f of files) {
    if (f.deleted) continue;
    if (f.dir !== dir && f.dir.startsWith(prefix)) {
      const rest = f.dir.slice(prefix.length);
      const childName = rest.split('/')[0];
      if (childName) subdirs.add(childName);
    }
  }
  for (const d of directories) {
    if (d !== dir && d.startsWith(prefix)) {
      const rest = d.slice(prefix.length);
      const childName = rest.split('/')[0];
      if (childName) subdirs.add(childName);
    }
  }
  return Array.from(subdirs).sort();
}

function directoryExistsInVfs(
  state: Pick<MissionRuntimeState, 'files' | 'missionIndex' | 'directories'>,
  targetDir: string
): boolean {
  const def = LINUX_MISSIONS[state.missionIndex];
  if (
    targetDir === '/' ||
    targetDir === '/home' ||
    targetDir === '/home/ubuntu' ||
    targetDir === def.initialCwd ||
    targetDir === def.requireTargetDir ||
    state.directories.includes(targetDir)
  ) {
    return true;
  }
  const prefix = `${targetDir}/`;
  if (state.directories.some((d) => d === targetDir || d.startsWith(prefix))) {
    return true;
  }
  return state.files.some(
    (f) => !f.deleted && (f.dir === targetDir || f.dir.startsWith(prefix))
  );
}

function formatByteSizeLabel(text: string): string {
  const bytes = Math.max(1, text.length);
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)}K`;
  return `${bytes}B`;
}

function checkFileEditRequirements(
  files: readonly VirtualFile[],
  req: LinuxMissionDefinition['requireFileEdits']
): boolean {
  if (!req) return true;
  const f = files.find((item) => !item.deleted && item.path === req.path);
  if (!f) return false;
  const content = f.content;
  const hasAll = req.mustContain.every((needle) => content.includes(needle));
  const lacksForbidden = (req.mustNotContain ?? []).every((bad) => !content.includes(bad));
  return hasAll && lacksForbidden;
}

function validateNginxFileText(content: string): { ok: true; hasWrongPortWarning: boolean } | { ok: false; err: string } {
  let openBraces = 0;
  let closeBraces = 0;
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    for (const ch of line) {
      if (ch === '{') openBraces += 1;
      if (ch === '}') closeBraces += 1;
    }
    const isBlockOpenOrClose = line.endsWith('{') || line === '}';
    if (!isBlockOpenOrClose && !line.endsWith(';')) {
      return {
        ok: false,
        err: `nginx: [emerg] unexpected end of parameter, expecting ";" in /etc/nginx/sites-enabled/app.conf:${i + 1}\n  Dòng ${i + 1}: "${line}" (Thiếu dấu chấm phẩy ";" ở cuối dòng!)\nnginx: configuration file /etc/nginx/nginx.conf test failed`,
      };
    }
  }
  if (openBraces !== closeBraces) {
    return {
      ok: false,
      err: 'nginx: [emerg] unexpected end of file, expecting "}" in /etc/nginx/sites-enabled/app.conf\nnginx: configuration file /etc/nginx/nginx.conf test failed',
    };
  }
  const hasWrongPortWarning = content.includes('127.0.0.1:9999');
  return { ok: true, hasWrongPortWarning };
}

export function createInitialMissionState(
  missionIndex: number,
  carryScore = 0,
  carryLearned: string[] = [],
  carryExploitPoints = 35
): MissionRuntimeState {
  const safeIdx = Math.max(0, Math.min(LINUX_MISSIONS.length - 1, missionIndex));
  const def = LINUX_MISSIONS[safeIdx];
  const domainInfo = KNOWLEDGE_DOMAINS.find((d) => d.id === def.domainId);

  const initialDirs = new Set<string>(['/', '/home', '/home/ubuntu', def.initialCwd]);
  for (const d of def.initialDirectories ?? []) initialDirs.add(d);
  for (const f of def.files) {
    const parts = f.dir.split('/').filter(Boolean);
    let acc = '';
    for (const p of parts) {
      acc += `/${p}`;
      initialDirs.add(acc);
    }
  }

  return {
    missionIndex: safeIdx,
    cwd: def.initialCwd,
    tracePercent: 0,
    traceFreezeTimer: 0,
    combo: 0,
    maxCombo: 0,
    exploitPoints: Math.max(35, carryExploitPoints),
    score: carryScore,
    commandsExecuted: 0,
    validCommandsCount: 0,
    mistakesCount: 0,
    learnedCommands: [...carryLearned],
    commandHistory: [],
    directories: Array.from(initialDirs).sort(),
    installedPackages: [...(def.initialPackages ?? ['curl', 'openssh-client', 'systemd', 'ufw'])],
    aptUpdated: false,
    userGroups: [...(def.initialUserGroups ?? ['ubuntu', 'sudo', 'docker'])],
    files: def.files.map((f) => ({
      ...f,
      group: f.group ?? (f.owner === 'root' ? 'root' : f.owner === 'syslog' ? 'adm' : 'ubuntu'),
    })),
    processes: def.processes.map((p) => ({ ...p })),
    ports: def.ports.map((pt) => ({ ...pt })),
    bridges: def.bridges.map((b) => ({ ...b })),
    containers: (def.containers ?? []).map((c) => ({ ...c })),
    k8sPods: (def.k8sPods ?? []).map((k) => ({ ...k })),
    ufwRules: [...(def.ufwRules ?? ['22/tcp                     LIMIT       Anywhere', '80,443/tcp                 ALLOW       Anywhere'])],
    envVars: { ...(def.envVars ?? { SHELL: '/bin/bash', USER: 'ubuntu', HOST: 'prod-node' }) },
    diskUsagePct: def.diskUsagePct ?? 34,
    visitedTargetDir: !def.requireTargetDir,
    scannedPorts: def.ports.length === 0,
    inspectedProcesses: !def.processes.some((p) => p.isThreat),
    executedScript: !def.requireExecFile,
    restartedService: !def.requireServiceRestart,
    safeEnvSet: !def.requireSafeEnvVar,
    cleanedJunk: !def.requireJunkClean,
    decodedCipher: !def.requireBase64Decode,
    dockerHandled: !def.requireDockerInspectOrRestart,
    nginxValidated: !def.requireNginxValidate,
    pm2Restarted: !def.requirePm2Restart,
    ufwHardened: !def.requireUfwHarden,
    sshKeyHardened: !def.requireChmod600,
    sshKeyGenerated: !def.requireSshKeygen,
    scpTransferred: !def.requireScpTransferred,
    journalInspected: !def.requireJournalctlInspect,
    k8sScaled: !def.requireK8sScale,
    terraformApplied: !def.requireTerraformApply,
    crackedToken: !def.requireTokenVerify,
    missionElapsedSec: 0,
    logs: [
      {
        id: nextLogId(),
        kind: 'ascii',
        text: `═══ [${def.codeName}] ${def.title.toUpperCase()} ═══`,
      },
      {
        id: nextLogId(),
        kind: 'info',
        text: `Lĩnh vực [${domainInfo?.title ?? 'Ubuntu'}]: ${def.ubuntuTopic}`,
      },
      {
        id: nextLogId(),
        kind: 'hint',
        text: `Tình huống: ${def.briefing}`,
      },
    ],
  };
}

export function computeTraceRatePerSec(
  state: MissionRuntimeState,
  mode: HackerMode
): number {
  if (mode === 'practice') {
    return 0;
  }
  const def = LINUX_MISSIONS[state.missionIndex];
  const threatBoost = state.processes
    .filter((p) => p.isThreat && !p.killed)
    .reduce((acc, p) => acc + p.traceBoostPerSec, 0);
  const junkPenalty = def.requireJunkClean && !state.cleanedJunk ? 0.08 : 0;
  const envDiscount = def.requireSafeEnvVar && state.safeEnvSet ? 0.65 : 1;
  return (def.baseTracePerSec + threatBoost + junkPenalty) * envDiscount;
}

export function tickMissionTrace(
  state: MissionRuntimeState,
  dtSec: number,
  mode: HackerMode
): MissionRuntimeState {
  const clampedDt = Math.max(0, Math.min(dtSec, 0.2));
  if (state.traceFreezeTimer > 0) {
    return {
      ...state,
      traceFreezeTimer: Math.max(0, state.traceFreezeTimer - clampedDt),
      missionElapsedSec: state.missionElapsedSec + clampedDt,
    };
  }
  const rate = computeTraceRatePerSec(state, mode);
  const nextTrace = Math.min(100, state.tracePercent + rate * clampedDt);
  return {
    ...state,
    tracePercent: nextTrace,
    missionElapsedSec: state.missionElapsedSec + clampedDt,
  };
}

export function getMissionObjectives(state: MissionRuntimeState): MissionObjectivesStatus {
  const def = LINUX_MISSIONS[state.missionIndex];
  const steps: { id: string; label: string; done: boolean }[] = [];

  if (def.requireTargetDir) {
    steps.push({ id: 'visit-dir', label: `Di chuyển tới thư mục đích (cd ${def.requireTargetDir})`, done: state.visitedTargetDir });
  }

  if (def.requireAptPackages && def.requireAptPackages.length > 0) {
    const installedAll = def.requireAptPackages.every((pkg) => state.installedPackages.includes(pkg));
    steps.push({
      id: 'apt-install',
      label: `Cập nhật kho gói & cài đặt (${def.requireAptPackages.join(', ')})`,
      done: installedAll,
    });
  }

  if (def.requireDirectories && def.requireDirectories.length > 0) {
    const createdAll = def.requireDirectories.every((dir) => state.directories.includes(dir));
    steps.push({
      id: 'mkdir-dirs',
      label: `Tạo thư mục triển khai (mkdir -p ${def.requireDirectories.join(', ')})`,
      done: createdAll,
    });
  }

  if (def.requireExtractedPaths && def.requireExtractedPaths.length > 0) {
    const extractedAll = def.requireExtractedPaths.every((p) => state.files.some((f) => !f.deleted && f.path === p));
    steps.push({
      id: 'tar-extract',
      label: `Giải nén gói release vào /var/www/app (tar -xzvf ...)`,
      done: extractedAll,
    });
  }

  const activeThreats = state.processes.filter((p) => p.isThreat);
  if (activeThreats.length > 0) {
    const killedCount = activeThreats.filter((p) => p.killed).length;
    steps.push({
      id: 'kill-threats',
      label: `Ngắt tiến trình quá tải/lỗi (ps aux → kill -9 PID) [${killedCount}/${activeThreats.length}]`,
      done: killedCount === activeThreats.length,
    });
  }

  if (def.requireJunkClean) {
    const junkFile = state.files.find((f) => f.isJunkBomb);
    steps.push({ id: 'clean-junk', label: `Dọn tệp rác làm đầy ổ đĩa (rm ${junkFile?.name ?? 'malware_bomb.tmp'})`, done: state.cleanedJunk });
  }

  if (def.requireSafeEnvVar) {
    steps.push({ id: 'set-env', label: `Thiết lập biến bảo vệ (export ${def.requireSafeEnvVar})`, done: state.safeEnvSet });
  }

  if (def.requireExecFile) {
    const fileName = def.requireExecFile.split('/').pop() ?? 'decrypt.sh';
    steps.push({ id: 'exec-script', label: `Cấp quyền & chạy script (chmod +x ${fileName} → ./${fileName})`, done: state.executedScript });
  }

  if (def.requireServiceRestart) {
    steps.push({ id: 'restart-svc', label: `Khởi động lại dịch vụ (systemctl restart ${def.requireServiceRestart})`, done: state.restartedService });
  }

  if (def.requireDockerInspectOrRestart) {
    steps.push({ id: 'docker-restart', label: `Khởi động lại container (docker restart ${def.requireDockerInspectOrRestart})`, done: state.dockerHandled });
  }

  if (def.requireFileEdits) {
    steps.push({
      id: 'edit-file',
      label: def.requireFileEdits.label,
      done: checkFileEditRequirements(state.files, def.requireFileEdits),
    });
  }

  if (def.requireNginxValidate) {
    steps.push({ id: 'nginx-test', label: `Kiểm tra & nạp Nginx (nginx -t → systemctl reload nginx)`, done: state.nginxValidated });
  }

  if (def.requirePm2Restart) {
    steps.push({ id: 'pm2-restart', label: `Nạp bản vá & khởi động lại app (pm2 restart app)`, done: state.pm2Restarted });
  }

  if (def.requireUfwHarden) {
    steps.push({ id: 'ufw-harden', label: `Chặn IP brute-force trên UFW (ufw deny from 185.220.101.9)`, done: state.ufwHardened });
  }

  if (def.requireOwnership) {
    const targetFile = state.files.find((f) => !f.deleted && f.path === def.requireOwnership!.path);
    const ownerOk = Boolean(
      targetFile &&
      targetFile.owner === def.requireOwnership.owner &&
      (!def.requireOwnership.group || targetFile.group === def.requireOwnership.group)
    );
    steps.push({
      id: 'chown-owner',
      label: `Đổi chủ sở hữu thư mục (chown -R ${def.requireOwnership.owner}${def.requireOwnership.group ? `:${def.requireOwnership.group}` : ''} /var/www/html/uploads)`,
      done: ownerOk,
    });
  }

  if (def.requireUserGroup) {
    steps.push({
      id: 'usermod-group',
      label: `Thêm tài khoản ubuntu vào nhóm ${def.requireUserGroup} (usermod -aG ${def.requireUserGroup} ubuntu)`,
      done: state.userGroups.includes(def.requireUserGroup),
    });
  }

  if (def.requireSshKeygen) {
    steps.push({ id: 'ssh-keygen', label: `Tạo cặp khóa SSH mới (ssh-keygen -t ed25519)`, done: state.sshKeyGenerated });
  }

  if (def.requireChmod600) {
    const keyName = def.requireChmod600.split('/').pop() ?? 'id_rsa';
    steps.push({ id: 'ssh-chmod', label: `Siết quyền khóa SSH (chmod 600 ${keyName})`, done: state.sshKeyHardened });
  }

  if (def.requireScpTransferred) {
    steps.push({ id: 'scp-transfer', label: `Truyền tệp qua SSH (scp deploy.env ubuntu@10.42.0.50:/srv/app/.env)`, done: state.scpTransferred });
  }

  if (def.requireJournalctlInspect) {
    steps.push({ id: 'journalctl-check', label: `Kiểm tra log systemd (journalctl -u ${def.requireJournalctlInspect})`, done: state.journalInspected });
  }

  if (def.requireBase64Decode) {
    steps.push({ id: 'decode-b64', label: `Giải mã chuỗi Base64 (echo ... | base64 -d)`, done: state.decodedCipher });
  }

  if (def.requireK8sScale) {
    steps.push({ id: 'k8s-scale', label: `Mở rộng cụm Kubernetes (kubectl scale --replicas=3)`, done: state.k8sScaled });
  }

  if (def.requireTerraformApply) {
    steps.push({ id: 'tf-apply', label: `Đồng bộ hạ tầng Cloud IaC (terraform apply)`, done: state.terraformApplied });
  }

  const bypassPorts = state.ports.filter((p) => p.needsBypass);
  if (bypassPorts.length > 0) {
    const bypassedCount = bypassPorts.filter((p) => p.bypassed).length;
    steps.push({
      id: 'bypass-ports',
      label: `Mở cổng tường lửa (ufw allow ${bypassPorts[0].port} hoặc bypass -p ${bypassPorts[0].port})`,
      done: bypassedCount === bypassPorts.length,
    });
  }

  if (state.bridges.length > 0) {
    const linkedCount = state.bridges.filter((b) => b.connected).length;
    steps.push({
      id: 'ascii-bridges',
      label: `Khôi phục mạch nối cổng mạng [${linkedCount}/${state.bridges.length}]`,
      done: linkedCount === state.bridges.length,
    });
  }

  if (def.requireTokenVerify) {
    steps.push({
      id: 'verify-token',
      label: `Trích xuất & xác nhận mã (verify ${def.targetToken})`,
      done: state.crackedToken,
    });
  }

  return {
    steps,
    allComplete: steps.every((s) => s.done),
  };
}

export function getSmartNextHint(state: MissionRuntimeState): {
  command: string;
  reason: string;
} {
  const def = LINUX_MISSIONS[state.missionIndex];

  if (def.requireTargetDir && !state.visitedTargetDir) {
    return { command: `cd ${def.requireTargetDir}`, reason: `Di chuyển vào thư mục ${def.requireTargetDir}.` };
  }

  if (def.requireAptPackages && def.requireAptPackages.length > 0) {
    const missing = def.requireAptPackages.find((pkg) => !state.installedPackages.includes(pkg));
    if (missing) {
      if (!state.aptUpdated) {
        return { command: 'sudo apt update', reason: 'Cập nhật danh sách kho gói Ubuntu trước khi cài đặt phần mềm.' };
      }
      return { command: `sudo apt install ${missing}`, reason: `Cài đặt gói "${missing}" bằng trình quản lý APT.` };
    }
  }

  if (def.requireDirectories && def.requireDirectories.length > 0) {
    const missingDir = def.requireDirectories.find((d) => !state.directories.includes(d));
    if (missingDir) {
      return { command: `mkdir -p ${missingDir}`, reason: `Tạo thư mục triển khai ${missingDir}.` };
    }
  }

  if (def.requireExtractedPaths && def.requireExtractedPaths.length > 0) {
    const missingExtract = def.requireExtractedPaths.some((p) => !state.files.some((f) => !f.deleted && f.path === p));
    if (missingExtract) {
      return { command: 'tar -xzvf release-v2.tar.gz -C /var/www/app', reason: 'Giải nén gói phát hành .tar.gz vào thư mục /var/www/app.' };
    }
  }

  const aliveThreat = state.processes.find((p) => p.isThreat && !p.killed);
  if (aliveThreat) {
    return { command: `kill -9 ${aliveThreat.pid}`, reason: `Tắt tiến trình PID ${aliveThreat.pid} đang chiếm tài nguyên CPU.` };
  }

  if (def.requireJunkClean && !state.cleanedJunk) {
    const junk = state.files.find((f) => f.isJunkBomb && !f.deleted);
    return { command: `rm ${junk?.name ?? 'malware_bomb.tmp'}`, reason: 'Xóa tệp rác khổng lồ để giải phóng dung lượng ổ đĩa.' };
  }

  if (def.requireSafeEnvVar && !state.safeEnvSet) {
    return { command: `export ${def.requireSafeEnvVar}`, reason: 'Thiết lập biến môi trường bảo vệ SAFE_MODE=1.' };
  }

  if (def.requireExecFile && !state.executedScript) {
    const f = state.files.find((item) => item.path === def.requireExecFile);
    const name = f?.name ?? 'decrypt.sh';
    if (!f?.executable) {
      return { command: `chmod +x ${name}`, reason: `Cấp quyền thực thi (+x) trước khi chạy ${name}.` };
    }
    return { command: `./${name}`, reason: `Chạy ${name} để thực thi kịch bản khôi phục.` };
  }

  if (def.requireServiceRestart && !state.restartedService) {
    return { command: `systemctl restart ${def.requireServiceRestart}`, reason: `Khởi động lại dịch vụ ${def.requireServiceRestart}.` };
  }

  if (def.requireDockerInspectOrRestart && !state.dockerHandled) {
    return { command: `docker restart ${def.requireDockerInspectOrRestart}`, reason: `Khởi động lại container ${def.requireDockerInspectOrRestart}.` };
  }

  if (def.requireFileEdits && !checkFileEditRequirements(state.files, def.requireFileEdits)) {
    const fileName = def.requireFileEdits.path.split('/').pop() ?? 'app.conf';
    return { command: `nano ${fileName}`, reason: def.requireFileEdits.label };
  }

  if (def.requireNginxValidate && !state.nginxValidated) {
    return { command: 'nginx -t', reason: 'Kiểm tra cú pháp app.conf trước khi reload Nginx.' };
  }

  if (def.requirePm2Restart && !state.pm2Restarted) {
    return { command: 'pm2 restart app', reason: 'Khởi động lại process Node app để áp dụng bản vá.' };
  }

  if (def.requireUfwHarden && !state.ufwHardened) {
    return { command: 'ufw deny from 185.220.101.9', reason: 'Chặn IP brute-force trên tường lửa UFW.' };
  }

  if (def.requireOwnership) {
    const targetFile = state.files.find((f) => !f.deleted && f.path === def.requireOwnership!.path);
    const ownerOk = Boolean(
      targetFile &&
      targetFile.owner === def.requireOwnership.owner &&
      (!def.requireOwnership.group || targetFile.group === def.requireOwnership.group)
    );
    if (!ownerOk) {
      return {
        command: `sudo chown -R ${def.requireOwnership.owner}${def.requireOwnership.group ? `:${def.requireOwnership.group}` : ''} /var/www/html/uploads`,
        reason: 'Đổi chủ sở hữu thư mục uploads để web app ghi được tệp.',
      };
    }
  }

  if (def.requireUserGroup && !state.userGroups.includes(def.requireUserGroup)) {
    return {
      command: `sudo usermod -aG ${def.requireUserGroup} ubuntu`,
      reason: `Thêm tài khoản ubuntu vào nhóm ${def.requireUserGroup}.`,
    };
  }

  if (def.requireSshKeygen && !state.sshKeyGenerated) {
    return { command: 'ssh-keygen -t ed25519', reason: 'Tạo cặp khóa SSH Ed25519 để xác thực an toàn.' };
  }

  if (def.requireChmod600 && !state.sshKeyHardened) {
    const keyShort = def.requireChmod600.startsWith('/home/ubuntu/')
      ? `~/.ssh/${def.requireChmod600.split('/').pop()}`
      : (def.requireChmod600.split('/').pop() ?? 'id_rsa');
    return { command: `chmod 600 ${keyShort}`, reason: 'Siết quyền đọc/ghi khóa riêng tư SSH về 600.' };
  }

  if (def.requireScpTransferred && !state.scpTransferred) {
    return { command: 'scp deploy.env ubuntu@10.42.0.50:/srv/app/.env', reason: 'Truyền tệp cấu hình deploy.env lên máy chủ đích.' };
  }

  if (def.requireJournalctlInspect && !state.journalInspected) {
    return { command: `journalctl -u ${def.requireJournalctlInspect}`, reason: `Kiểm tra nhật ký dịch vụ ${def.requireJournalctlInspect} với journalctl.` };
  }

  if (def.requireBase64Decode && !state.decodedCipher) {
    return { command: `echo ${def.requireBase64Decode} | base64 -d`, reason: 'Giải mã chuỗi Base64 qua pipe để lấy mã gốc.' };
  }

  if (def.requireK8sScale && !state.k8sScaled) {
    return { command: 'kubectl scale --replicas=3', reason: 'Mở rộng cụm Kubernetes lên 3 replica để khôi phục Pod.' };
  }

  if (def.requireTerraformApply && !state.terraformApplied) {
    return { command: 'terraform apply', reason: 'Đồng bộ hạ tầng Cloud với Terraform.' };
  }

  const lockedPort = state.ports.find((p) => p.needsBypass && !p.bypassed);
  if (lockedPort) {
    return { command: `ufw allow ${lockedPort.port}`, reason: `Mở cổng tường lửa ${lockedPort.port} (${lockedPort.service}).` };
  }

  const openBridge = state.bridges.find((b) => !b.connected);
  if (openBridge) {
    return { command: `link ${openBridge.port}`, reason: `Nối thông mạch kết nối cổng :${openBridge.port}.` };
  }

  const quickProbe = def.quickCommands.find(
    (c) => !c.startsWith('verify ') && !c.startsWith('crack ') && !state.learnedCommands.includes(c.split(/\s+/)[0])
  );
  if (def.requireTokenVerify && !state.crackedToken && quickProbe && state.validCommandsCount === 0) {
    return { command: quickProbe, reason: `Dùng "${quickProbe}" để soi dữ liệu log/cấu hình.` };
  }

  return { command: `verify ${def.targetToken}`, reason: `Xác nhận mã "${def.targetToken}" để hoàn thành bài học!` };
}

export function computeMissionRank(tracePercent: number, mistakesCount: number): 'S' | 'A' | 'B' | 'C' {
  if (tracePercent < 30 && mistakesCount <= 1) return 'S';
  if (tracePercent < 55 && mistakesCount <= 2) return 'A';
  if (tracePercent < 80) return 'B';
  return 'C';
}

export function renderAsciiPatchDiagram(bridges: AsciiBridgeNode[], ports: VirtualPort[]): string {
  if (bridges.length === 0) return '';
  const segments = bridges.map((b) => {
    const portInfo = ports.find((p) => p.port === b.requiresBypassPort);
    const lockedByFirewall = Boolean(portInfo && portInfo.needsBypass && !portInfo.bypassed);
    if (b.connected) return `══╬[p${b.port}:OK]══▶`;
    if (lockedByFirewall) return `··╳[p${b.port}:LOCK]··`;
    return `··?[p${b.port}:WAIT]··`;
  });
  return `[ETH0] ${segments.join(' ')} [CORE]`;
}

function recordLearned(prev: string[], cmdName: string): string[] {
  return prev.includes(cmdName) ? prev : [...prev, cmdName];
}

function resolveFileMatch(files: VirtualFile[], cwd: string, targetArg: string): VirtualFile | undefined {
  const cleanArg = targetArg.trim().replace(/^["']|["']$/g, '');
  if (!cleanArg) return undefined;
  const resolvedPath = cleanArg.startsWith('/') ? normalizeVfsPath('/', cleanArg) : normalizeVfsPath(cwd, cleanArg);
  return (
    files.find((f) => !f.deleted && f.path === resolvedPath) ??
    files.find((f) => !f.deleted && f.dir === cwd && f.name === cleanArg) ??
    files.find((f) => !f.deleted && f.path === cleanArg)
  );
}

function suggestTypoCorrection(cmd: string): string | null {
  const map: Record<string, string> = {
    sl: 'ls -la',
    gerp: 'grep',
    grpe: 'grep',
    kll: 'kill -9',
    chmd: 'chmod +x',
    chwon: 'chown -R',
    mkidr: 'mkdir -p',
    nnao: 'nano',
    systmctl: 'systemctl',
    dokcer: 'docker ps',
    dockre: 'docker ps',
    kubctl: 'kubectl get pods',
    kubetcl: 'kubectl get pods',
    ngix: 'nginx -t',
    bypas: 'bypass -p',
    crak: 'verify',
    verfy: 'verify',
  };
  return map[cmd] ?? null;
}

function decodeBase64Str(input: string): string | null {
  try {
    const clean = input.replace(/^["']|["']$/g, '').trim();
    if (!clean) return null;
    if (typeof atob === 'function') return atob(clean);
    return Buffer.from(clean, 'base64').toString('utf8');
  } catch {
    return null;
  }
}

export interface CommandOutcome {
  nextState: MissionRuntimeState;
  missionCleared: boolean;
  fx: 'tick' | 'hit' | 'kill' | 'link' | 'error' | 'clear_mission';
  openNanoPath?: string;
}

export function saveNanoFile(
  state: MissionRuntimeState,
  rawTargetPath: string,
  newContent: string
): CommandOutcome {
  const def = LINUX_MISSIONS[state.missionIndex];
  const resolvedPath = normalizeVfsPath(state.cwd, rawTargetPath);
  const slashIdx = resolvedPath.lastIndexOf('/');
  const dir = slashIdx <= 0 ? '/' : resolvedPath.slice(0, slashIdx);
  const name = resolvedPath.slice(slashIdx + 1) || 'untitled.txt';

  const existingIdx = state.files.findIndex((f) => !f.deleted && f.path === resolvedPath);
  const nextFiles =
    existingIdx !== -1
      ? state.files.map((f, i) =>
          i === existingIdx ? { ...f, content: newContent, size: formatByteSizeLabel(newContent) } : f
        )
      : [
          ...state.files,
          {
            path: resolvedPath,
            name,
            dir,
            permissions: '-rw-r--r--',
            owner: 'ubuntu',
            group: 'ubuntu',
            size: formatByteSizeLabel(newContent),
            hidden: name.startsWith('.'),
            content: newContent,
          },
        ];

  const nextDirs = state.directories.includes(dir) ? state.directories : [...state.directories, dir].sort();
  const invalidatedNginx = Boolean(def.validateNginxConfigPath && resolvedPath === def.validateNginxConfigPath);
  const nextCombo = state.combo + 1;
  const lineCount = newContent.split('\n').length;

  const updatedState: MissionRuntimeState = {
    ...state,
    files: nextFiles,
    directories: nextDirs,
    nginxValidated: invalidatedNginx ? false : state.nginxValidated,
    combo: nextCombo,
    maxCombo: Math.max(state.maxCombo, nextCombo),
    validCommandsCount: state.validCommandsCount + 1,
    score: state.score + 75,
    learnedCommands: recordLearned(state.learnedCommands, 'nano'),
    logs: [
      ...state.logs,
      {
        id: nextLogId(),
        kind: 'success' as const,
        text: `[NANO SAVED] Đã ghi ${lineCount} dòng vào ${resolvedPath}${invalidatedNginx ? ' — Hãy chạy "nginx -t" & "systemctl reload nginx" để kiểm chứng!' : ''}`,
      },
    ].slice(-150),
  };

  const objectives = getMissionObjectives(updatedState);
  if (objectives.allComplete) {
    updatedState.score += Math.round((100 - updatedState.tracePercent) * 6) + def.id * 120;
  }

  return {
    nextState: updatedState,
    missionCleared: objectives.allComplete,
    fx: objectives.allComplete ? 'clear_mission' : 'hit',
  };
}

export function useHackerPowerup(
  state: MissionRuntimeState,
  powerup: 'freeze' | 'cloak' | 'hint',
  mode: HackerMode = 'speed'
): CommandOutcome {
  if (powerup === 'freeze') {
    const cost = 30;
    if (state.exploitPoints < cost) {
      return {
        fx: 'error',
        missionCleared: false,
        nextState: {
          ...state,
          logs: [...state.logs, { id: nextLogId(), kind: 'warn', text: `[THIẾU EP] Cần ${cost} EP để gia hạn SLA 6s (đang có ${state.exploitPoints} EP).` }],
        },
      };
    }
    return {
      fx: 'link',
      missionCleared: false,
      nextState: {
        ...state,
        exploitPoints: state.exploitPoints - cost,
        traceFreezeTimer: Math.max(state.traceFreezeTimer, 6.0),
        logs: [...state.logs, { id: nextLogId(), kind: 'ascii', text: '[SLA FREEZE] Đã tạm đóng băng đồng hồ cảnh báo SLA 6.0s! (-30 EP)' }],
      },
    };
  }

  if (powerup === 'cloak') {
    const cost = 40;
    if (state.exploitPoints < cost) {
      return {
        fx: 'error',
        missionCleared: false,
        nextState: {
          ...state,
          logs: [...state.logs, { id: nextLogId(), kind: 'warn', text: `[THIẾU EP] Cần ${cost} EP để kích hoạt Mitigation -22% (đang có ${state.exploitPoints} EP).` }],
        },
      };
    }
    return {
      fx: 'link',
      missionCleared: false,
      nextState: {
        ...state,
        exploitPoints: state.exploitPoints - cost,
        tracePercent: Math.max(0, state.tracePercent - 22),
        logs: [...state.logs, { id: nextLogId(), kind: 'success', text: '[MITIGATION OK] Điều hướng tải dự phòng! SLA Alert giảm -22%. (-40 EP)' }],
      },
    };
  }

  const cost = mode === 'practice' ? 0 : 15;
  const smart = getSmartNextHint(state);
  if (state.exploitPoints < cost) {
    return {
      fx: 'tick',
      missionCleared: false,
      nextState: {
        ...state,
        logs: [...state.logs, { id: nextLogId(), kind: 'hint', text: `[RUNBOOK] Hãy kiểm tra lại bước: ${smart.reason}` }],
      },
    };
  }
  const def = LINUX_MISSIONS[state.missionIndex];
  const safeReason = smart.reason.replace(def.targetToken, '<MÃ_ĐỌC_TỪ_LOG>');
  return {
    fx: 'hit',
    missionCleared: false,
    nextState: {
      ...state,
      exploitPoints: state.exploitPoints - cost,
      logs: [
        ...state.logs,
        {
          id: nextLogId(),
          kind: 'hint',
          text:
            mode === 'practice'
              ? `[GỢI Ý SANDBOX] Thử lệnh: "${smart.command}" — ${smart.reason} (Miễn phí Sandbox)`
              : `[GỢI Ý THỰC CHIẾN] Hướng xử lý: ${safeReason} (Gợi ý lệnh bắt đầu: "${smart.command.split(' ')[0]}") (-15 EP)`,
        },
      ],
    },
  };
}

export function toggleAsciiBridgeNode(
  state: MissionRuntimeState,
  bridgeIdOrPort: string | number
): CommandOutcome {
  const def = LINUX_MISSIONS[state.missionIndex];
  const idx = state.bridges.findIndex(
    (b) => b.id.toLowerCase() === String(bridgeIdOrPort).toLowerCase() || String(b.port) === String(bridgeIdOrPort)
  );
  if (idx === -1) {
    return {
      fx: 'error',
      missionCleared: false,
      nextState: {
        ...state,
        logs: [...state.logs, { id: nextLogId(), kind: 'error', text: `[LỖI MẠCH] Không tìm thấy cổng "${bridgeIdOrPort}".` }],
      },
    };
  }

  const target = state.bridges[idx];
  if (target.requiresBypassPort) {
    const reqPort = state.ports.find((p) => p.port === target.requiresBypassPort);
    if (reqPort && reqPort.needsBypass && !reqPort.bypassed) {
      return {
        fx: 'error',
        missionCleared: false,
        nextState: {
          ...state,
          mistakesCount: state.mistakesCount + 1,
          logs: [...state.logs, { id: nextLogId(), kind: 'error', text: `[TƯỜNG LỬA CHẶN] Cổng :${target.requiresBypassPort} đang khóa — hãy chạy "ufw allow ${target.requiresBypassPort}" (hoặc "bypass -p ${target.requiresBypassPort}") trước.` }],
        },
      };
    }
  }

  if (target.connected) {
    return {
      fx: 'tick',
      missionCleared: false,
      nextState: { ...state, logs: [...state.logs, { id: nextLogId(), kind: 'info', text: `Cổng :${target.port} đã kết nối ổn định.` }] },
    };
  }

  const nextBridges = state.bridges.map((b, i) => (i === idx ? { ...b, connected: true } : b));
  const nextCombo = state.combo + 1;
  const nextState: MissionRuntimeState = {
    ...state,
    bridges: nextBridges,
    combo: nextCombo,
    maxCombo: Math.max(state.maxCombo, nextCombo),
    exploitPoints: state.exploitPoints + 16,
    validCommandsCount: state.validCommandsCount + 1,
    score: state.score + 85 + nextCombo * 15,
    traceFreezeTimer: nextCombo % 3 === 0 ? Math.max(state.traceFreezeTimer, 2.5) : state.traceFreezeTimer,
    learnedCommands: recordLearned(state.learnedCommands, 'ss'),
    logs: [
      ...state.logs,
      { id: nextLogId(), kind: 'ascii', text: `[LINK OK] ${renderAsciiPatchDiagram(nextBridges, state.ports)}` },
    ],
  };
  const objectives = getMissionObjectives(nextState);
  if (objectives.allComplete) {
    nextState.score += Math.round((100 - nextState.tracePercent) * 6) + def.id * 120;
  }
  return {
    fx: objectives.allComplete ? 'clear_mission' : 'link',
    missionCleared: objectives.allComplete,
    nextState,
  };
}

function produceStageOutput(
  state: MissionRuntimeState,
  stageRaw: string
): { ok: true; text: string; learned?: string[]; markDecoded?: string } | { ok: false; err: string } {
  const toks = stageRaw.trim().split(/\s+/);
  const raw0 = toks[0]?.toLowerCase() ?? '';
  const cmd = raw0 === 'sudo' && toks.length > 1 ? toks[1].toLowerCase() : raw0;
  const args = raw0 === 'sudo' && toks.length > 1 ? toks.slice(2) : toks.slice(1);

  if (cmd === 'echo') {
    return { ok: true, text: args.join(' ').replace(/^["']|["']$/g, '') };
  }
  if (cmd === 'whoami') {
    return { ok: true, text: 'ubuntu' };
  }
  if (cmd === 'pwd') {
    return { ok: true, text: state.cwd, learned: ['cd'] };
  }
  if (cmd === 'id') {
    const gidMap: Record<string, number> = { ubuntu: 1000, sudo: 27, docker: 999, 'www-data': 33, adm: 4 };
    const groupsFormatted = state.userGroups.map((g, idx) => `${gidMap[g] ?? 1000 + idx}(${g})`).join(',');
    return { ok: true, text: `uid=1000(ubuntu) gid=1000(ubuntu) groups=${groupsFormatted}`, learned: ['chown'] };
  }
  if (cmd === 'groups') {
    return { ok: true, text: state.userGroups.join(' '), learned: ['chown'] };
  }
  if (cmd === 'uname') {
    return { ok: true, text: args.includes('-a') ? 'Linux prod-node 6.8.0-45-generic #45-Ubuntu SMP x86_64 GNU/Linux' : 'Linux' };
  }
  if (cmd === 'ls' || cmd === 'll' || cmd === 'dir') {
    const showAll = cmd === 'll' || args.some((a) => a.includes('a'));
    const longFmt = cmd === 'll' || args.some((a) => a.includes('l'));
    const pathArg = args.find((a) => !a.startsWith('-'));
    const targetDir = pathArg ? normalizeVfsPath(state.cwd, pathArg) : state.cwd;
    if (!directoryExistsInVfs(state, targetDir)) {
      return { ok: false, err: `ls: cannot access '${pathArg}': No such file or directory` };
    }
    const activeFiles = state.files.filter((f) => !f.deleted && f.dir === targetDir);
    const childDirs = getSubdirectoriesInCwd(state.files, targetDir, state.directories);
    const visibleDirs = childDirs.filter((d) => showAll || !d.startsWith('.'));
    const visibleFiles = activeFiles.filter((f) => showAll || !f.hidden);
    const dirLines = visibleDirs.map((d) => (longFmt ? `drwxr-xr-x 2 ubuntu   ubuntu     4.0K ${d}/` : `${d}/`));
    const fileLines = visibleFiles.map((f) =>
      longFmt ? `${f.permissions} 1 ${f.owner.padEnd(8)} ${(f.group ?? f.owner).padEnd(8)} ${f.size.padStart(6)} ${f.name}` : f.name
    );
    return { ok: true, text: [...dirLines, ...fileLines].join('\n'), learned: ['ls'] };
  }
  if (cmd === 'env' || cmd === 'printenv') {
    return {
      ok: true,
      text: Object.entries(state.envVars).map(([k, v]) => `${k}=${v}`).join('\n'),
      learned: ['env'],
    };
  }
  if (cmd === 'ps') {
    const header = 'PID   USER     %CPU  %MEM  COMMAND';
    const rows = state.processes
      .filter((p) => !p.killed)
      .map((p) => `${String(p.pid).padEnd(6)}${p.user.padEnd(9)}${p.cpu.padEnd(6)}${p.mem.padEnd(6)}${p.command}${p.isThreat ? '  <-- [CẢNH BÁO]' : ''}`);
    return { ok: true, text: [header, ...rows].join('\n'), learned: ['ps'] };
  }
  if (cmd === 'ss' || cmd === 'scan') {
    const rows = state.ports.map((p) => `${p.proto.padEnd(7)}${String(p.port).padEnd(8)}${(p.bypassed ? 'BYPASSED' : p.state).padEnd(8)}${p.service.padEnd(15)}${p.note}`);
    return { ok: true, text: rows.length > 0 ? rows.join('\n') : 'tcp    22      OPEN    openssh', learned: ['ss'] };
  }
  if (cmd === 'ufw') {
    return { ok: true, text: `Status: active\n${state.ufwRules.join('\n')}`, learned: ['ufw'] };
  }
  if (cmd === 'docker' && args[0]?.toLowerCase() === 'logs') {
    const c = state.containers.find((x) => x.name === (args[1] ?? ''));
    if (!c) return { ok: false, err: `docker: No such container: ${args[1] ?? ''}` };
    return { ok: true, text: c.logs, learned: ['docker_ps'] };
  }
  if (cmd === 'kubectl' && args[0]?.toLowerCase() === 'logs') {
    const pod = state.k8sPods.find((p) => p.name.includes(args[1] ?? ''));
    if (!pod) return { ok: false, err: `kubectl: pod "${args[1] ?? ''}" not found` };
    return { ok: true, text: pod.logs, learned: ['kubectl'] };
  }
  if (cmd === 'cat' || cmd === 'head' || cmd === 'tail' || cmd === 'grep') {
    if (cmd === 'grep') {
      const cleanArgs = args.filter((a) => !a.startsWith('-'));
      const pattern = cleanArgs[0]?.replace(/^["']|["']$/g, '') ?? '';
      const fName = cleanArgs[1];
      const scope = fName
        ? [resolveFileMatch(state.files, state.cwd, fName)].filter((x): x is VirtualFile => Boolean(x))
        : state.files.filter((f) => !f.deleted);
      if (!pattern || scope.length === 0) return { ok: false, err: 'grep: kiểm tra từ khóa và tên tệp.' };
      const regex = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const lines: string[] = [];
      for (const f of scope) {
        const body = f.requiresExecToReveal && !f.executable ? f.content : f.execOutput ? `${f.content}\n${f.execOutput}` : f.content;
        for (const l of body.split('\n')) {
          if (regex.test(l)) lines.push(l);
        }
      }
      return { ok: true, text: lines.join('\n'), learned: ['grep'] };
    }
    const fTarget = args.find((a) => !a.startsWith('-') && !/^\d+$/.test(a)) ?? '';
    const file = resolveFileMatch(state.files, state.cwd, fTarget);
    if (!file) return { ok: false, err: `${cmd}: ${fTarget}: No such file or directory` };
    const nIdx = args.indexOf('-n');
    const nCount = nIdx !== -1 && /^\d+$/.test(args[nIdx + 1] ?? '') ? Number(args[nIdx + 1]) : 4;
    const rawLines = file.content.split('\n');
    const out = cmd === 'tail' ? rawLines.slice(-nCount).join('\n') : cmd === 'head' ? rawLines.slice(0, nCount).join('\n') : file.content;
    return { ok: true, text: out, learned: ['cat'] };
  }
  return { ok: false, err: `Pipe stage "${cmd}" chưa được hỗ trợ ở đầu ống dẫn.` };
}

function applyPipeFilter(
  inputText: string,
  filterRaw: string
): { ok: true; text: string; learned?: string[]; decodedPayload?: string } | { ok: false; err: string } {
  const toks = filterRaw.trim().split(/\s+/);
  const cmd = toks[0]?.toLowerCase() ?? '';
  const args = toks.slice(1);
  const lines = inputText ? inputText.split('\n') : [];

  if (cmd === 'grep') {
    const invert = args.some((a) => a === '-v');
    const pattern = args.filter((a) => !a.startsWith('-'))[0]?.replace(/^["']|["']$/g, '') ?? '';
    if (!pattern) return { ok: false, err: 'grep: thiếu từ khóa lọc.' };
    const regex = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const filtered = lines.filter((l) => (invert ? !regex.test(l) : regex.test(l)));
    return { ok: true, text: filtered.join('\n'), learned: ['grep', 'pipe'] };
  }
  if (cmd === 'wc') {
    if (args.includes('-l') || args.length === 0) {
      return { ok: true, text: `${lines.filter((l) => l.length > 0).length} dòng`, learned: ['pipe'] };
    }
    return { ok: true, text: `${inputText.split(/\s+/).filter(Boolean).length} từ`, learned: ['pipe'] };
  }
  if (cmd === 'head' || cmd === 'tail') {
    const nIdx = args.indexOf('-n');
    const count = nIdx !== -1 && /^\d+$/.test(args[nIdx + 1] ?? '') ? Number(args[nIdx + 1]) : 5;
    const sliced = cmd === 'head' ? lines.slice(0, count) : lines.slice(-count);
    return { ok: true, text: sliced.join('\n'), learned: ['pipe'] };
  }
  if (cmd === 'sort') {
    return { ok: true, text: [...lines].sort().join('\n'), learned: ['pipe'] };
  }
  if (cmd === 'uniq') {
    return { ok: true, text: Array.from(new Set(lines)).join('\n'), learned: ['pipe'] };
  }
  if (cmd === 'base64') {
    const decoded = decodeBase64Str(inputText);
    if (!decoded) return { ok: false, err: 'base64: invalid input' };
    return { ok: true, text: `[BASE64 DECODED] => TOKEN=[${decoded}]`, learned: ['base64', 'pipe'], decodedPayload: decoded };
  }
  return { ok: false, err: `Pipe filter "${cmd}" không hợp lệ (hỗ trợ: grep, wc -l, head, tail, sort, uniq, base64 -d).` };
}

export function executeHackerCommand(
  state: MissionRuntimeState,
  rawInput: string,
  mode: HackerMode = 'speed'
): CommandOutcome {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { nextState: state, missionCleared: false, fx: 'tick' };
  }

  const def = LINUX_MISSIONS[state.missionIndex];
  const promptEcho = `ubuntu@prod-node:${state.cwd}$ ${trimmed}`;

  // Record command into runtime history
  const nextHistory = state.commandHistory[0] === trimmed
    ? state.commandHistory
    : [trimmed, ...state.commandHistory].slice(0, 40);

  if (trimmed.includes('&&')) {
    const parts = trimmed.split('&&').map((s) => s.trim()).filter(Boolean);
    let current = { ...state, commandHistory: nextHistory };
    let cleared = false;
    let lastFx: CommandOutcome['fx'] = 'tick';
    let pendingNanoPath: string | undefined;
    for (const part of parts) {
      const outcome = executeHackerCommand(current, part, mode);
      current = outcome.nextState;
      lastFx = outcome.fx;
      if (outcome.openNanoPath) {
        pendingNanoPath = outcome.openNanoPath;
      }
      // Short-circuit && just like real Bash: abort remaining chain if command fails!
      if (outcome.fx === 'error') {
        break;
      }
      if (outcome.missionCleared) {
        cleared = true;
        break;
      }
    }
    return { nextState: current, missionCleared: cleared, fx: lastFx, openNanoPath: pendingNanoPath };
  }

  // Output redirection (> overwrite or >> append)
  const redirMatch = (() => {
    let inSingle = false;
    let inDouble = false;
    let matchIdx = -1;
    let matchLen = 0;
    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (ch === "'" && !inDouble) {
        inSingle = !inSingle;
      } else if (ch === '"' && !inSingle) {
        inDouble = !inDouble;
      } else if (!inSingle && !inDouble && ch === '>') {
        const prev = i > 0 ? trimmed[i - 1] : '';
        if (prev === '-' || prev === '=') continue;
        if (trimmed[i + 1] === '>') {
          matchIdx = i;
          matchLen = 2;
          i += 1;
        } else {
          matchIdx = i;
          matchLen = 1;
        }
      }
    }
    if (matchIdx === -1) return null;
    const cmdPart = trimmed.slice(0, matchIdx).trim();
    const targetRaw = trimmed.slice(matchIdx + matchLen).trim().replace(/^["']|["']$/g, '');
    if (!cmdPart || !targetRaw) return null;
    return {
      cmdPart,
      redirOp: (matchLen === 2 ? '>>' : '>') as '>>' | '>',
      targetRaw,
    };
  })();

  if (redirMatch) {
    let outputText = '';
    let learnedSet = new Set<string>(state.learnedCommands);

    if (redirMatch.cmdPart.includes('|')) {
      const segments = redirMatch.cmdPart.split('|').map((s) => s.trim()).filter(Boolean);
      const firstStage = segments.length > 0 ? produceStageOutput(state, segments[0]) : { ok: false as const, err: 'Lệnh trước pipe trống.' };
      if (!firstStage.ok) {
        return {
          fx: 'error',
          missionCleared: false,
          nextState: {
            ...state,
            commandHistory: nextHistory,
            commandsExecuted: state.commandsExecuted + 1,
            mistakesCount: state.mistakesCount + 1,
            logs: [...state.logs, { id: nextLogId(), kind: 'cmd' as const, text: promptEcho }, { id: nextLogId(), kind: 'error' as const, text: firstStage.err }].slice(-150),
          },
        };
      }
      outputText = firstStage.text;
      for (const tag of firstStage.learned ?? []) learnedSet.add(tag);
      learnedSet.add('pipe');
      for (let i = 1; i < segments.length; i++) {
        const res = applyPipeFilter(outputText, segments[i]);
        if (!res.ok) {
          return {
            fx: 'error',
            missionCleared: false,
            nextState: {
              ...state,
              commandHistory: nextHistory,
              commandsExecuted: state.commandsExecuted + 1,
              mistakesCount: state.mistakesCount + 1,
              logs: [...state.logs, { id: nextLogId(), kind: 'cmd' as const, text: promptEcho }, { id: nextLogId(), kind: 'error' as const, text: res.err }].slice(-150),
            },
          };
        }
        outputText = res.text;
        for (const tag of res.learned ?? []) learnedSet.add(tag);
      }
    } else {
      const stage = produceStageOutput(state, redirMatch.cmdPart);
      if (!stage.ok) {
        return {
          fx: 'error',
          missionCleared: false,
          nextState: {
            ...state,
            commandHistory: nextHistory,
            commandsExecuted: state.commandsExecuted + 1,
            mistakesCount: state.mistakesCount + 1,
            logs: [...state.logs, { id: nextLogId(), kind: 'cmd' as const, text: promptEcho }, { id: nextLogId(), kind: 'error' as const, text: stage.err }].slice(-150),
          },
        };
      }
      outputText = stage.text;
      for (const tag of stage.learned ?? []) learnedSet.add(tag);
    }

    const resolvedTarget = normalizeVfsPath(state.cwd, redirMatch.targetRaw);
    const slashIdx = resolvedTarget.lastIndexOf('/');
    const targetDir = slashIdx <= 0 ? '/' : resolvedTarget.slice(0, slashIdx);
    const targetName = resolvedTarget.slice(slashIdx + 1);
    if (!targetName || !directoryExistsInVfs(state, targetDir)) {
      return {
        fx: 'error',
        missionCleared: false,
        nextState: {
          ...state,
          commandHistory: nextHistory,
          commandsExecuted: state.commandsExecuted + 1,
          mistakesCount: state.mistakesCount + 1,
          logs: [
            ...state.logs,
            { id: nextLogId(), kind: 'cmd' as const, text: promptEcho },
            { id: nextLogId(), kind: 'error' as const, text: `bash: ${redirMatch.targetRaw}: No such file or directory` },
          ].slice(-150),
        },
      };
    }

    const existingIdx = state.files.findIndex((f) => !f.deleted && f.path === resolvedTarget);
    const existingContent = existingIdx !== -1 ? state.files[existingIdx].content : '';
    const nextContent =
      redirMatch.redirOp === '>>'
        ? existingContent.length > 0
          ? `${existingContent}\n${outputText}`
          : outputText
        : outputText;

    const nextFiles =
      existingIdx !== -1
        ? state.files.map((f, i) =>
            i === existingIdx ? { ...f, content: nextContent, size: formatByteSizeLabel(nextContent) } : f
          )
        : [
            ...state.files,
            {
              path: resolvedTarget,
              name: targetName,
              dir: targetDir,
              permissions: '-rw-r--r--',
              owner: 'ubuntu',
              group: 'ubuntu',
              size: formatByteSizeLabel(nextContent),
              hidden: targetName.startsWith('.'),
              content: nextContent,
            },
          ];

    learnedSet.add('nano');
    const invalidatedNginx = Boolean(def.validateNginxConfigPath && resolvedTarget === def.validateNginxConfigPath);
    const nextCombo = state.combo + 1;
    const merged: MissionRuntimeState = {
      ...state,
      commandHistory: nextHistory,
      files: nextFiles,
      nginxValidated: invalidatedNginx ? false : state.nginxValidated,
      combo: nextCombo,
      maxCombo: Math.max(state.maxCombo, nextCombo),
      exploitPoints: state.exploitPoints + 12,
      score: state.score + 55 + nextCombo * 8,
      commandsExecuted: state.commandsExecuted + 1,
      validCommandsCount: state.validCommandsCount + 1,
      learnedCommands: Array.from(learnedSet),
      logs: [
        ...state.logs,
        { id: nextLogId(), kind: 'cmd' as const, text: promptEcho },
        {
          id: nextLogId(),
          kind: 'success' as const,
          text: `[REDIR ${redirMatch.redirOp}] Đã ${redirMatch.redirOp === '>>' ? 'ghi nối' : 'ghi đè'} vào ${resolvedTarget}`,
        },
      ].slice(-150),
    };
    const objectives = getMissionObjectives(merged);
    if (objectives.allComplete) {
      merged.score += Math.round((100 - merged.tracePercent) * 6) + def.id * 120;
    }
    return {
      nextState: merged,
      missionCleared: objectives.allComplete,
      fx: objectives.allComplete ? 'clear_mission' : 'hit',
    };
  }

  // Multi-stage Unix Pipe (|)
  if (trimmed.includes('|')) {
    const segments = trimmed.split('|').map((s) => s.trim()).filter(Boolean);
    if (segments.length >= 2) {
      const firstStage = produceStageOutput(state, segments[0]);
      if (!firstStage.ok) {
        return {
          fx: 'error',
          missionCleared: false,
          nextState: {
            ...state,
            commandHistory: nextHistory,
            commandsExecuted: state.commandsExecuted + 1,
            mistakesCount: state.mistakesCount + 1,
            logs: [
              ...state.logs,
              { id: nextLogId(), kind: 'cmd' as const, text: promptEcho },
              { id: nextLogId(), kind: 'error' as const, text: firstStage.err },
            ].slice(-150),
          },
        };
      }

      let pipeData = firstStage.text;
      let learnedSet = new Set<string>([...state.learnedCommands, ...(firstStage.learned ?? []), 'pipe']);
      let decodedCipherMatch = state.decodedCipher;

      for (let i = 1; i < segments.length; i++) {
        const res = applyPipeFilter(pipeData, segments[i]);
        if (!res.ok) {
          return {
            fx: 'error',
            missionCleared: false,
            nextState: {
              ...state,
              commandHistory: nextHistory,
              commandsExecuted: state.commandsExecuted + 1,
              mistakesCount: state.mistakesCount + 1,
              logs: [
                ...state.logs,
                { id: nextLogId(), kind: 'cmd' as const, text: promptEcho },
                { id: nextLogId(), kind: 'error' as const, text: res.err },
              ].slice(-150),
            },
          };
        }
        pipeData = res.text;
        for (const tag of res.learned ?? []) learnedSet.add(tag);
        if (res.decodedPayload) {
          if (
            (def.requireBase64Decode && firstStage.text.includes(def.requireBase64Decode)) ||
            res.decodedPayload === def.targetToken
          ) {
            decodedCipherMatch = true;
          }
        }
      }

      const nextCombo = state.combo + 1;
      const merged: MissionRuntimeState = {
        ...state,
        commandHistory: nextHistory,
        combo: nextCombo,
        maxCombo: Math.max(state.maxCombo, nextCombo),
        exploitPoints: state.exploitPoints + 20,
        score: state.score + 85 + nextCombo * 12,
        commandsExecuted: state.commandsExecuted + 1,
        validCommandsCount: state.validCommandsCount + 1,
        decodedCipher: decodedCipherMatch,
        learnedCommands: Array.from(learnedSet),
        logs: [
          ...state.logs,
          { id: nextLogId(), kind: 'cmd' as const, text: promptEcho },
          {
            id: nextLogId(),
            kind: pipeData.length > 0 ? ('success' as const) : ('warn' as const),
            text: pipeData.length > 0 ? pipeData : '(Không khớp dòng nào)',
          },
        ].slice(-150),
      };
      return { fx: 'hit', missionCleared: false, nextState: merged };
    }
  }

function tokenizeShellArgs(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }
    current += ch;
  }
  if (current.length > 0) tokens.push(current);
  return tokens;
}

  const tokens = tokenizeShellArgs(trimmed);
  if (tokens.length === 0) return { fx: 'tick', missionCleared: false, nextState: state };
  const cmdRaw = tokens[0].toLowerCase();
  const cmd = cmdRaw === 'sudo' && tokens.length > 1 ? tokens[1].toLowerCase() : cmdRaw;
  const args = cmdRaw === 'sudo' && tokens.length > 1 ? tokens.slice(2) : tokens.slice(1);

  const appendCmdLog = (
    extraLogs: Omit<TerminalLogLine, 'id'>[],
    updates: Partial<MissionRuntimeState> = {},
    fx: CommandOutcome['fx'] = 'tick',
    isValid = true,
    learnedTag?: string
  ): CommandOutcome => {
    const nextCombo = isValid ? state.combo + 1 : 0;
    const freezeTriggered = isValid && nextCombo > 0 && nextCombo % 3 === 0;
    const freezeTimer = freezeTriggered ? Math.max(state.traceFreezeTimer, 2.5) : state.traceFreezeTimer;
    const epEarned = isValid ? (freezeTriggered ? 22 : 12) : 0;

    const comboLogs: TerminalLogLine[] = freezeTriggered
      ? [{ id: nextLogId(), kind: 'ascii', text: `★ COMBO x${nextCombo} STREAK! Đóng băng SLA 2.5s & +22 EP!` }]
      : [];

    const merged: MissionRuntimeState = {
      ...state,
      ...updates,
      commandHistory: nextHistory,
      combo: nextCombo,
      maxCombo: Math.max(state.maxCombo, nextCombo),
      exploitPoints: (updates.exploitPoints ?? state.exploitPoints) + epEarned,
      traceFreezeTimer: freezeTimer,
      commandsExecuted: state.commandsExecuted + 1,
      validCommandsCount: state.validCommandsCount + (isValid ? 1 : 0),
      mistakesCount: state.mistakesCount + (isValid ? 0 : 1),
      learnedCommands: learnedTag
        ? recordLearned(updates.learnedCommands ?? state.learnedCommands, learnedTag)
        : (updates.learnedCommands ?? state.learnedCommands),
      logs: [
        ...state.logs,
        { id: nextLogId(), kind: 'cmd' as const, text: promptEcho },
        ...extraLogs.map((l): TerminalLogLine => ({ ...l, id: nextLogId() })),
        ...comboLogs,
      ].slice(-150),
    };

    const objectives = getMissionObjectives(merged);
    if (objectives.allComplete) {
      merged.score += Math.round((100 - merged.tracePercent) * 6) + def.id * 120;
    }

    return {
      nextState: merged,
      missionCleared: objectives.allComplete,
      fx: objectives.allComplete ? 'clear_mission' : fx,
    };
  };

  if (cmd === 'clear' || cmd === 'cls') {
    return {
      fx: 'tick',
      missionCleared: false,
      nextState: {
        ...state,
        commandHistory: nextHistory,
        commandsExecuted: state.commandsExecuted + 1,
        logs: [{ id: nextLogId(), kind: 'info', text: `Terminal đã dọn sạch (Ctrl+L). [${def.codeName}] ${def.title}` }],
      },
    };
  }

  if (cmd === 'history') {
    const entries = [...nextHistory]
      .reverse()
      .map((line, i) => `  ${String(i + 1).padStart(2, ' ')}  ${line}`);
    return appendCmdLog(
      [{ kind: 'info', text: entries.length > 0 ? entries.join('\n') : '(Chưa có lịch sử lệnh)' }],
      {},
      'tick',
      true
    );
  }

  if (cmd === 'freeze' || cmd === 'cloak' || cmd === 'hint') {
    return useHackerPowerup({ ...state, commandHistory: nextHistory }, cmd, mode);
  }

  // Standard --help support on any known Ubuntu command
  if (args.includes('--help') && MAN_PAGES[cmd]) {
    return appendCmdLog([{ kind: 'hint', text: `HƯỚNG DẪN (${cmd.toUpperCase()}) :: ${MAN_PAGES[cmd]}` }], {}, 'tick', true);
  }

  // Everyday Ubuntu workstation inspection commands (safe, zero penalties)
  if (cmd === 'whoami') {
    return appendCmdLog([{ kind: 'info', text: 'ubuntu' }], {}, 'tick', true);
  }
  if (cmd === 'id') {
    const gidMap: Record<string, number> = { ubuntu: 1000, sudo: 27, docker: 999, 'www-data': 33, adm: 4 };
    const groupsFormatted = state.userGroups.map((g, idx) => `${gidMap[g] ?? 1000 + idx}(${g})`).join(',');
    return appendCmdLog(
      [{ kind: 'info', text: `uid=1000(ubuntu) gid=1000(ubuntu) groups=${groupsFormatted}` }],
      { score: state.score + 20 },
      'hit',
      true,
      'chown'
    );
  }
  if (cmd === 'groups') {
    return appendCmdLog([{ kind: 'info', text: state.userGroups.join(' ') }], {}, 'tick', true, 'chown');
  }
  if (cmd === 'hostname') {
    return appendCmdLog([{ kind: 'info', text: 'prod-node' }], {}, 'tick', true);
  }
  if (cmd === 'uname') {
    return appendCmdLog([{ kind: 'info', text: args.includes('-a') ? 'Linux prod-node 6.8.0-45-generic #45-Ubuntu SMP x86_64 GNU/Linux' : 'Linux' }], {}, 'tick', true);
  }
  if (cmd === 'date') {
    return appendCmdLog([{ kind: 'info', text: new Date().toUTCString() }], {}, 'tick', true);
  }
  if (cmd === 'uptime') {
    const threatLoad = state.processes.filter((p) => p.isThreat && !p.killed).length * 2.4;
    const load1 = (0.35 + threatLoad).toFixed(2);
    return appendCmdLog([{ kind: 'info', text: ` 14:22:08 up 42 days,  6:15,  1 user,  load average: ${load1}, 1.12, 0.85` }], {}, 'tick', true);
  }
  if (cmd === 'free') {
    return appendCmdLog(
      [{ kind: 'info', text: '               total        used        free      shared  buff/cache   available\nMem:            16Gi       4.2Gi       8.9Gi       128Mi       2.9Gi      11.4Gi\nSwap:          2.0Gi          0B       2.0Gi' }],
      {},
      'tick',
      true
    );
  }
  if (cmd === 'top' || cmd === 'htop') {
    const header = 'PID   USER     %CPU  %MEM  COMMAND';
    const rows = state.processes
      .filter((p) => !p.killed)
      .map((p) => `${String(p.pid).padEnd(6)}${p.user.padEnd(9)}${p.cpu.padEnd(6)}${p.mem.padEnd(6)}${p.command}${p.isThreat ? '  <-- [TẢI CAO!]' : ''}`);
    return appendCmdLog(
      [{ kind: 'info', text: `top - Load avg: ${state.processes.some((p) => p.isThreat && !p.killed) ? '3.82' : '0.35'} | MiB Mem: 16384 total\n${header}\n${rows.join('\n')}` }],
      { inspectedProcesses: true },
      'hit',
      true,
      'ps'
    );
  }
  if (cmd === 'echo') {
    return appendCmdLog([{ kind: 'info', text: args.join(' ').replace(/^["']|["']$/g, '') }], {}, 'tick', true);
  }

  if (cmd === 'mkdir') {
    const hasParents = args.some((a) => a === '-p' || a === '--parents' || (a.startsWith('-') && a.includes('p')));
    const dirArgs = args.filter((a) => !a.startsWith('-'));
    if (dirArgs.length === 0) {
      return appendCmdLog([{ kind: 'error', text: 'mkdir: thiếu tên thư mục (vd: mkdir -p /var/www/app)' }], {}, 'error', false);
    }
    const nextDirs = new Set(state.directories);
    const created: string[] = [];
    for (const rawDir of dirArgs) {
      const resolved = normalizeVfsPath(state.cwd, rawDir);
      const slashIdx = resolved.lastIndexOf('/');
      const parentDir = slashIdx <= 0 ? '/' : resolved.slice(0, slashIdx);
      if (!hasParents && !directoryExistsInVfs({ ...state, directories: Array.from(nextDirs) }, parentDir)) {
        return appendCmdLog(
          [{ kind: 'error', text: `mkdir: cannot create directory '${rawDir}': No such file or directory (Thêm cờ "-p": mkdir -p ${rawDir})` }],
          {},
          'error',
          false
        );
      }
      if (hasParents) {
        const segs = resolved.split('/').filter(Boolean);
        let acc = '';
        for (const s of segs) {
          acc += `/${s}`;
          nextDirs.add(acc);
        }
      } else {
        if (nextDirs.has(resolved)) {
          return appendCmdLog([{ kind: 'error', text: `mkdir: cannot create directory '${rawDir}': File exists` }], {}, 'error', false);
        }
        nextDirs.add(resolved);
      }
      created.push(resolved);
    }
    return appendCmdLog(
      [{ kind: 'success', text: `[MKDIR OK] Đã tạo thư mục: ${created.join(', ')}` }],
      { directories: Array.from(nextDirs).sort(), score: state.score + 45 },
      'hit',
      true,
      'mkdir'
    );
  }

  if (cmd === 'touch') {
    const fileArgs = args.filter((a) => !a.startsWith('-'));
    if (fileArgs.length === 0) {
      return appendCmdLog([{ kind: 'error', text: 'touch: thiếu tên tệp (vd: touch .env)' }], {}, 'error', false);
    }
    let nextFiles = [...state.files];
    const touched: string[] = [];
    for (const rawFile of fileArgs) {
      const resolved = normalizeVfsPath(state.cwd, rawFile);
      const slashIdx = resolved.lastIndexOf('/');
      const dir = slashIdx <= 0 ? '/' : resolved.slice(0, slashIdx);
      const name = resolved.slice(slashIdx + 1);
      if (!name || !directoryExistsInVfs(state, dir)) {
        return appendCmdLog([{ kind: 'error', text: `touch: cannot touch '${rawFile}': No such file or directory` }], {}, 'error', false);
      }
      const existing = nextFiles.find((f) => !f.deleted && f.path === resolved);
      if (!existing) {
        nextFiles = [
          ...nextFiles,
          {
            path: resolved,
            name,
            dir,
            permissions: '-rw-r--r--',
            owner: 'ubuntu',
            group: 'ubuntu',
            size: '0B',
            hidden: name.startsWith('.'),
            content: '',
          },
        ];
      }
      touched.push(resolved);
    }
    return appendCmdLog(
      [{ kind: 'success', text: `[TOUCH OK] ${touched.join(', ')}` }],
      { files: nextFiles, score: state.score + 30 },
      'hit',
      true,
      'mkdir'
    );
  }

  if (cmd === 'cp' || cmd === 'mv') {
    const fileArgs = args.filter((a) => !a.startsWith('-'));
    const srcArg = fileArgs[0];
    const dstArg = fileArgs[1];
    if (!srcArg || !dstArg) {
      return appendCmdLog([{ kind: 'error', text: `Cú pháp: ${cmd} <nguồn> <đích>` }], {}, 'error', false);
    }
    const srcFile = resolveFileMatch(state.files, state.cwd, srcArg);
    if (!srcFile) {
      return appendCmdLog([{ kind: 'error', text: `${cmd}: cannot stat '${srcArg}': No such file or directory` }], {}, 'error', false);
    }
    const rawDstPath = normalizeVfsPath(state.cwd, dstArg);
    const dstIsDir = directoryExistsInVfs(state, rawDstPath);
    const destPath = dstIsDir
      ? rawDstPath === '/'
        ? `/${srcFile.name}`
        : `${rawDstPath}/${srcFile.name}`
      : rawDstPath;
    const slashIdx = destPath.lastIndexOf('/');
    const destDir = slashIdx <= 0 ? '/' : destPath.slice(0, slashIdx);
    const destName = destPath.slice(slashIdx + 1);
    if (!destName || !directoryExistsInVfs(state, destDir)) {
      return appendCmdLog([{ kind: 'error', text: `${cmd}: cannot access '${dstArg}': No such directory` }], {}, 'error', false);
    }

    const filtered = state.files.filter((f) => {
      if (!f.deleted && f.path === destPath) return false;
      if (cmd === 'mv' && f.path === srcFile.path) return false;
      return true;
    });
    const newEntry: VirtualFile = {
      ...srcFile,
      path: destPath,
      dir: destDir,
      name: destName,
      hidden: destName.startsWith('.'),
    };
    const invalidatedNginx = Boolean(
      def.validateNginxConfigPath &&
        (srcFile.path === def.validateNginxConfigPath || destPath === def.validateNginxConfigPath)
    );
    return appendCmdLog(
      [{ kind: 'success', text: `[${cmd.toUpperCase()} OK] ${srcFile.path} -> ${destPath}` }],
      {
        files: [...filtered, newEntry],
        nginxValidated: invalidatedNginx ? false : state.nginxValidated,
        score: state.score + 40,
      },
      'hit',
      true,
      'mkdir'
    );
  }

  if (cmd === 'nano' || cmd === 'vi' || cmd === 'vim') {
    const targetArg = args.find((a) => !a.startsWith('-'));
    if (!targetArg) {
      return appendCmdLog([{ kind: 'error', text: `Cú pháp: ${cmd} <tên_file> (vd: nano app.conf)` }], {}, 'error', false);
    }
    const resolvedPath = normalizeVfsPath(state.cwd, targetArg);
    const slashIdx = resolvedPath.lastIndexOf('/');
    const parentDir = slashIdx <= 0 ? '/' : resolvedPath.slice(0, slashIdx);
    const fileName = resolvedPath.slice(slashIdx + 1);
    if (!fileName || !directoryExistsInVfs(state, parentDir)) {
      return appendCmdLog(
        [{ kind: 'error', text: `${cmd}: Thư mục "${parentDir}" chưa tồn tại (Hãy chạy "mkdir -p ${parentDir}" trước).` }],
        {},
        'error',
        false
      );
    }
    return {
      fx: 'hit',
      missionCleared: false,
      openNanoPath: resolvedPath,
      nextState: {
        ...state,
        commandHistory: nextHistory,
        commandsExecuted: state.commandsExecuted + 1,
        validCommandsCount: state.validCommandsCount + 1,
        learnedCommands: recordLearned(state.learnedCommands, 'nano'),
        logs: [
          ...state.logs,
          { id: nextLogId(), kind: 'cmd' as const, text: promptEcho },
          {
            id: nextLogId(),
            kind: 'info' as const,
            text: `[NANO] Mở trình soạn thảo ${resolvedPath} (Ctrl+O để Lưu · Ctrl+X để Thoát).`,
          },
        ].slice(-150),
      },
    };
  }

  if (cmd === 'man') {
    const topic = (args[0] ?? '').toLowerCase();
    if (topic && MAN_PAGES[topic]) {
      return appendCmdLog([{ kind: 'hint', text: `MAN(${topic.toUpperCase()}) :: ${MAN_PAGES[topic]}` }], {}, 'tick', true);
    }
    if (topic) {
      return appendCmdLog([{ kind: 'warn', text: `Chưa có trang hướng dẫn cho "${topic}". Gõ "man" hoặc "help" để xem các lệnh của bài này.` }], {}, 'tick', true);
    }
    const tips = def.lessonTips.map((t) => `  • ${t.syntax.padEnd(28, ' ')} → ${t.meaning}`).join('\n');
    return appendCmdLog([{ kind: 'hint', text: `=== HƯỚNG DẪN BÀI ${def.id} (${def.codeName}) ===\n${tips}` }], {}, 'tick', true);
  }

  if (cmd === 'help') {
    const tips = def.lessonTips.map((t) => `  • ${t.syntax.padEnd(28, ' ')} → ${t.meaning}`).join('\n');
    return appendCmdLog([{ kind: 'hint', text: `=== GỢI Ý BÀI ${def.id} (${def.codeName}) ===\n${tips}\nMẹo: Gõ whoami, id, pwd, ls -la, free -h, uptime, nano <file>, man <lệnh> bất cứ lúc nào.` }], {}, 'tick', true);
  }

  if (cmd === 'pwd') {
    return appendCmdLog([{ kind: 'info', text: state.cwd }], {}, 'tick', true, 'cd');
  }

  if (cmd === 'cd') {
    const dest = args[0] ?? '/home/ubuntu';
    const nextCwd = normalizeVfsPath(state.cwd, dest);
    if (!directoryExistsInVfs(state, nextCwd)) {
      return appendCmdLog(
        [{ kind: 'error', text: `bash: cd: ${dest}: Không có thư mục này (Thử "find / -name *.log" để tìm đường dẫn).` }],
        {},
        'error',
        false
      );
    }
    const reachedTarget = Boolean(def.requireTargetDir && nextCwd === def.requireTargetDir);
    return appendCmdLog(
      [{ kind: reachedTarget ? 'success' : 'info', text: reachedTarget ? `[CD OK] Đã vào ${nextCwd}` : `cwd -> ${nextCwd}` }],
      { cwd: nextCwd, visitedTargetDir: state.visitedTargetDir || reachedTarget, score: state.score + (reachedTarget ? 45 : 10) },
      reachedTarget ? 'hit' : 'tick',
      true,
      'cd'
    );
  }

  if (cmd === 'ls' || cmd === 'll' || cmd === 'dir') {
    const showAll = cmd === 'll' || args.some((a) => a.includes('a'));
    const longFmt = cmd === 'll' || args.some((a) => a.includes('l'));
    const pathArg = args.find((a) => !a.startsWith('-'));
    const targetDir = pathArg ? normalizeVfsPath(state.cwd, pathArg) : state.cwd;

    if (!directoryExistsInVfs(state, targetDir)) {
      return appendCmdLog(
        [{ kind: 'error', text: `ls: cannot access '${pathArg}': No such file or directory` }],
        {},
        'error',
        false
      );
    }

    const activeFiles = state.files.filter((f) => !f.deleted && f.dir === targetDir);
    const childDirs = getSubdirectoriesInCwd(state.files, targetDir, state.directories);
    const visibleDirs = childDirs.filter((d) => showAll || !d.startsWith('.'));
    const visibleFiles = activeFiles.filter((f) => showAll || !f.hidden);

    if (visibleDirs.length === 0 && visibleFiles.length === 0) {
      return appendCmdLog(
        [{ kind: 'warn', text: '(Thư mục trống hoặc file đang bị ẩn — thử gõ "ls -la"!)' }],
        {},
        'tick',
        true,
        'ls'
      );
    }

    const dirLines = visibleDirs.map((d) =>
      longFmt ? `drwxr-xr-x 2 ubuntu   ubuntu     4.0K ${d}/` : `${d}/`
    );
    const fileLines = visibleFiles.map((f) =>
      longFmt ? `${f.permissions} 1 ${f.owner.padEnd(8)} ${(f.group ?? f.owner).padEnd(8)} ${f.size.padStart(6)} ${f.name}` : f.name
    );
    return appendCmdLog(
      [{ kind: 'info', text: [...dirLines, ...fileLines].join('\n') }],
      { score: state.score + 15 },
      'hit',
      true,
      'ls'
    );
  }

  if (cmd === 'du') {
    const targetDir = state.cwd;
    const filesHere = state.files.filter((f) => !f.deleted && (f.dir === targetDir || f.dir.startsWith(`${targetDir}/`)));
    const lines = filesHere.map((f) => `${f.size.padEnd(7)} ${f.path}`);
    return appendCmdLog(
      [{ kind: 'info', text: lines.length > 0 ? lines.join('\n') : '4.0K    .' }],
      { score: state.score + 25 },
      'hit',
      true,
      'df'
    );
  }

  if (cmd === 'cat' || cmd === 'head' || cmd === 'tail' || cmd === 'less') {
    const target = args.find((a) => !a.startsWith('-') && !/^\d+$/.test(a));
    if (!target) {
      return appendCmdLog([{ kind: 'error', text: `Thiếu tên tệp. Ví dụ: ${cmd} readme.txt` }], {}, 'error', false);
    }
    if (target === '/etc/os-release') {
      return appendCmdLog([{ kind: 'info', text: 'PRETTY_NAME="Ubuntu 24.04.1 LTS"\nVERSION_ID="24.04"\nID=ubuntu' }], {}, 'hit', true, 'cat');
    }
    const file = resolveFileMatch(state.files, state.cwd, target);
    if (!file) {
      return appendCmdLog([{ kind: 'error', text: `${cmd}: ${target}: Không tìm thấy tệp (Thử gõ "ls -la" để xem tên tệp trong thư mục hiện tại)` }], {}, 'error', false);
    }
    const nIdx = args.indexOf('-n');
    const lineCount = nIdx !== -1 && /^\d+$/.test(args[nIdx + 1] ?? '') ? Number(args[nIdx + 1]) : 4;
    const allLines = file.content.split('\n');
    const output = cmd === 'tail' ? allLines.slice(-lineCount).join('\n') : cmd === 'head' ? allLines.slice(0, lineCount).join('\n') : file.content;
    return appendCmdLog([{ kind: 'noise', text: output }], { score: state.score + 25 }, 'hit', true, 'cat');
  }

  if (cmd === 'grep') {
    const cleanArgs = args.filter((a) => !a.startsWith('-'));
    const pattern = cleanArgs[0]?.replace(/^["']|["']$/g, '');
    const targetName = cleanArgs[1];
    if (!pattern) {
      return appendCmdLog([{ kind: 'error', text: 'Cú pháp: grep <từ_khóa> <tệp>' }], {}, 'error', false);
    }
    const scopeFiles = targetName
      ? [resolveFileMatch(state.files, state.cwd, targetName)].filter((x): x is VirtualFile => Boolean(x))
      : state.files.filter((f) => !f.deleted && f.dir === state.cwd);
    if (scopeFiles.length === 0) {
      return appendCmdLog([{ kind: 'error', text: `grep: ${targetName ?? '.'}: Không tìm thấy tệp phù hợp` }], {}, 'error', false);
    }
    const regex = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const matches: string[] = [];
    for (const f of scopeFiles) {
      const txt = f.requiresExecToReveal && !f.executable ? f.content : f.execOutput ? `${f.content}\n${f.execOutput}` : f.content;
      for (const line of txt.split('\n')) {
        if (regex.test(line)) matches.push(`${f.name}: ${line}`);
      }
    }
    return appendCmdLog(
      [{ kind: matches.length > 0 ? 'success' : 'warn', text: matches.length > 0 ? matches.join('\n') : `(Không khớp "${pattern}")` }],
      { score: state.score + (matches.length > 0 ? 45 : 0) },
      'hit',
      true,
      'grep'
    );
  }

  if (cmd === 'find') {
    const nameFlagIdx = args.findIndex((a) => a === '-name' || a === '-iname');
    const typeFlagIdx = args.findIndex((a) => a === '-type');
    const dirArg = args.find(
      (a, idx) =>
        !a.startsWith('-') &&
        !a.includes('*') &&
        idx !== nameFlagIdx + 1 &&
        idx !== typeFlagIdx + 1
    );
    const typeFilter = typeFlagIdx >= 0 ? args[typeFlagIdx + 1]?.toLowerCase() : null;
    if (typeFilter === 'd') {
      const dirs = Array.from(new Set(state.files.filter((f) => !f.deleted).map((f) => f.dir)));
      return appendCmdLog(
        [{ kind: 'success', text: dirs.join('\n') || state.cwd }],
        { score: state.score + 30 },
        'hit',
        true,
        'find'
      );
    }
    const patternRaw =
      (nameFlagIdx >= 0 ? args[nameFlagIdx + 1] : undefined) ??
      args.find((a) => a.includes('*') || a.includes('.')) ??
      '*';
    const cleanPat = patternRaw.replace(/^["']|["']$/g, '').replace(/\*/g, '');
    const scopedDir = dirArg ? normalizeVfsPath(state.cwd, dirArg) : null;
    const hits = state.files.filter((f) => {
      if (f.deleted) return false;
      if (scopedDir && scopedDir !== '/' && !f.path.startsWith(scopedDir)) return false;
      return !cleanPat || f.path.toLowerCase().includes(cleanPat.toLowerCase());
    });
    return appendCmdLog(
      [{ kind: hits.length > 0 ? 'success' : 'warn', text: hits.length > 0 ? hits.map((h) => h.path).join('\n') : 'Không tìm thấy.' }],
      { score: state.score + 40 },
      'hit',
      true,
      'find'
    );
  }

  if (cmd === 'env' || cmd === 'printenv') {
    return appendCmdLog(
      [{ kind: 'info', text: Object.entries(state.envVars).map(([k, v]) => `${k}=${v}`).join('\n') }],
      { score: state.score + 30 },
      'hit',
      true,
      'env'
    );
  }

  if (cmd === 'export') {
    const assign = args[0] ?? '';
    if (!assign.includes('=')) {
      return appendCmdLog([{ kind: 'error', text: 'Cú pháp: export SAFE_MODE=1' }], {}, 'error', false);
    }
    const [k, ...rest] = assign.split('=');
    const val = rest.join('=').trim();
    const matchedReq = Boolean(def.requireSafeEnvVar && `${k.trim()}=${val}`.toUpperCase() === def.requireSafeEnvVar.toUpperCase());
    return appendCmdLog(
      [{ kind: 'success', text: matchedReq ? `[SAFE_MODE=1] Tốc độ SLA Alert giảm 35% & hạ -12%!` : `Đặt ${k}=${val}` }],
      {
        envVars: { ...state.envVars, [k.trim()]: val },
        safeEnvSet: state.safeEnvSet || matchedReq,
        tracePercent: matchedReq ? Math.max(0, state.tracePercent - 12) : state.tracePercent,
        score: state.score + (matchedReq ? 85 : 15),
      },
      'hit',
      true,
      'env'
    );
  }

  if (cmd === 'df') {
    const pct = state.diskUsagePct;
    return appendCmdLog(
      [{ kind: pct >= 90 ? 'warn' : 'info', text: `Filesystem      Size  Used Avail Use% Mounted on\n/dev/nvme0n1p1   64G   ${pct >= 90 ? '63G' : '20G'}  ${pct >= 90 ? '1G' : '44G'}  ${pct}% /` }],
      { score: state.score + 25 },
      'hit',
      true,
      'df'
    );
  }

  if (cmd === 'rm') {
    const target = args.find((a) => !a.startsWith('-'));
    if (!target) {
      return appendCmdLog([{ kind: 'error', text: 'rm: thiếu tên tệp cần xóa (vd: rm note.txt)' }], {}, 'error', false);
    }
    const file = resolveFileMatch(state.files, state.cwd, target);
    if (!file) {
      return appendCmdLog([{ kind: 'error', text: `rm: cannot remove '${target}': No such file or directory` }], {}, 'error', false);
    }
    if (file.isJunkBomb) {
      const nextFiles = state.files.map((f) => (f.path === file.path ? { ...f, deleted: true } : f));
      return appendCmdLog(
        [{ kind: 'success', text: `[DISK CLEANED] Đã xóa ${file.name}! Dung lượng về 28% & SLA Alert giảm -18%!` }],
        { files: nextFiles, diskUsagePct: 28, cleanedJunk: true, tracePercent: Math.max(0, state.tracePercent - 18), score: state.score + 95 },
        'kill',
        true,
        'df'
      );
    }
    const isProtected =
      file.path === def.requireExecFile ||
      file.path === def.requireFileEdits?.path ||
      file.path === def.requireChmod600 ||
      file.path === def.validateNginxConfigPath ||
      file.path.startsWith('/etc/') ||
      file.path.startsWith('/var/log/') ||
      file.path.startsWith('/var/backups/');
    if (isProtected) {
      return appendCmdLog(
        [{ kind: 'error', text: `rm: từ chối xóa tệp hệ thống/bài học quan trọng "${file.name}".` }],
        {},
        'error',
        false
      );
    }
    const nextFiles = state.files.map((f) => (f.path === file.path ? { ...f, deleted: true } : f));
    return appendCmdLog(
      [{ kind: 'success', text: `[RM OK] Đã xóa tệp ${file.path}.` }],
      { files: nextFiles, score: state.score + 20 },
      'hit',
      true,
      'mkdir'
    );
  }

  if (cmd === 'decode' || cmd === 'base64') {
    const b64Arg = args.filter((a) => !a.startsWith('-'))[0] ?? '';
    const decoded = decodeBase64Str(b64Arg);
    if (!decoded) {
      return appendCmdLog([{ kind: 'error', text: 'Cú pháp: echo <mã> | base64 -d hoặc decode <mã>' }], {}, 'error', false);
    }
    const matched = Boolean((def.requireBase64Decode && b64Arg.includes(def.requireBase64Decode)) || decoded === def.targetToken);
    return appendCmdLog(
      [{ kind: 'success', text: `[BASE64 DECODED] => TOKEN=[${decoded}]` }],
      { decodedCipher: state.decodedCipher || matched, score: state.score + 85 },
      'hit',
      true,
      'base64'
    );
  }

  if (cmd === 'crontab') {
    return appendCmdLog([{ kind: 'info', text: (def.crontabLines ?? ['# Không có cronjob bất thường.']).join('\n') }], { score: state.score + 30 }, 'hit', true, 'systemctl');
  }

  if (cmd === 'ip' || cmd === 'ping') {
    const txt =
      cmd === 'ip'
        ? '2: eth0: <BROADCAST,MULTICAST,UP> mtu 1500 state UP\n    inet 10.42.0.14/24 brd 10.42.0.255 scope global eth0'
        : 'PING 10.42.0.1: 56 data bytes\n64 bytes from 10.42.0.1: icmp_seq=1 ttl=64 time=0.42 ms';
    return appendCmdLog([{ kind: 'info', text: txt }], { score: state.score + 25 }, 'hit', true, 'ip');
  }

  // Domain 5: Docker CLI
  if (cmd === 'docker') {
    const sub = (args[0] ?? 'ps').toLowerCase();
    if (sub === 'ps') {
      if (state.containers.length === 0) {
        return appendCmdLog([{ kind: 'info', text: 'CONTAINER ID   IMAGE   STATUS   NAMES\n(Không có container trên máy chủ này)' }], {}, 'tick', true, 'docker_ps');
      }
      const rows = state.containers.map((c) => `${c.id}   ${c.image.padEnd(15)} ${c.status.padEnd(23)} ${c.name} (${c.ports})`);
      return appendCmdLog([{ kind: 'info', text: `CONTAINER ID   IMAGE           STATUS                  NAMES\n${rows.join('\n')}` }], { score: state.score + 35 }, 'hit', true, 'docker_ps');
    }
    if (sub === 'logs') {
      const cName = args[1] ?? '';
      const c = state.containers.find((x) => x.name === cName || x.id.startsWith(cName));
      if (!c) return appendCmdLog([{ kind: 'error', text: `Error: No such container: ${cName}` }], {}, 'error', false);
      return appendCmdLog([{ kind: 'success', text: c.logs }], { score: state.score + 55 }, 'hit', true, 'docker_ps');
    }
    if (sub === 'exec') {
      const cName = args[1] ?? '';
      const c = state.containers.find((x) => x.name === cName);
      if (!c) return appendCmdLog([{ kind: 'error', text: `Error: No such container: ${cName}` }], {}, 'error', false);
      const innerCmd = args.slice(2).join(' ');
      const fileHit = state.files.find((f) => innerCmd.includes(f.name) || innerCmd.includes(f.path));
      return appendCmdLog(
        [{ kind: 'success', text: fileHit ? fileHit.content : `[docker exec ${c.name}] OK` }],
        { score: state.score + 65 },
        'hit',
        true,
        'docker_exec'
      );
    }
    if (sub === 'restart') {
      const cName = args[1] ?? '';
      const idx = state.containers.findIndex((x) => x.name === cName);
      if (idx === -1) return appendCmdLog([{ kind: 'error', text: `Error: No such container: ${cName}` }], {}, 'error', false);
      const nextContainers = state.containers.map((c, i) => (i === idx ? { ...c, status: 'Up 1 second (healthy)', restarted: true } : c));
      return appendCmdLog(
        [{ kind: 'success', text: `[DOCKER RESTART OK] Container "${cName}" đã khôi phục trạng thái healthy!` }],
        { containers: nextContainers, dockerHandled: true, score: state.score + 85 },
        'link',
        true,
        'docker_exec'
      );
    }
  }

  // Package Management (apt / dpkg) & Archives (tar / unzip)
  if (cmd === 'apt' || cmd === 'apt-get') {
    const sub = (args[0] ?? '').toLowerCase();
    if (sub === 'update') {
      return appendCmdLog(
        [
          {
            kind: 'success',
            text:
              'Hit:1 http://archive.ubuntu.com/ubuntu noble InRelease\nGet:2 http://security.ubuntu.com/ubuntu noble-security InRelease [126 kB]\nFetched 126 kB in 1s\nReading package lists... Done · Kho gói Ubuntu đã sẵn sàng!',
          },
        ],
        { aptUpdated: true, score: state.score + 45 },
        'hit',
        true,
        'apt'
      );
    }
    if (sub === 'install') {
      const pkgs = args.slice(1).filter((a) => !a.startsWith('-'));
      if (pkgs.length === 0) {
        return appendCmdLog([{ kind: 'error', text: 'Cú pháp: sudo apt install <tên_gói> (vd: sudo apt install jq)' }], {}, 'error', false);
      }
      if (!state.aptUpdated) {
        return appendCmdLog(
          [{ kind: 'error', text: `E: Unable to locate package ${pkgs[0]}\nDanh sách kho gói chưa được đồng bộ — hãy chạy "sudo apt update" trước!` }],
          {},
          'error',
          false
        );
      }
      const nextPkgs = Array.from(new Set([...state.installedPackages, ...pkgs]));
      return appendCmdLog(
        [{ kind: 'success', text: `Reading package lists... Done\nUnpacking ${pkgs.join(', ')}...\nSetting up ${pkgs.join(', ')}... Done!` }],
        { installedPackages: nextPkgs, score: state.score + 80 },
        'hit',
        true,
        'apt'
      );
    }
    if (sub === 'list') {
      const rows = state.installedPackages.map((p) => `${p}/noble,now 1.0 amd64 [installed]`);
      return appendCmdLog([{ kind: 'info', text: rows.join('\n') }], {}, 'tick', true, 'apt');
    }
    return appendCmdLog([{ kind: 'error', text: 'Hỗ trợ: sudo apt update | sudo apt install <gói> | apt list --installed' }], {}, 'error', false);
  }

  if (cmd === 'dpkg') {
    const rows = state.installedPackages.map((p, i) => `ii  ${p.padEnd(18)} ${i + 1}.0-ubuntu1   amd64`);
    return appendCmdLog([{ kind: 'info', text: rows.join('\n') }], {}, 'tick', true, 'apt');
  }

  if (cmd === 'tar' || cmd === 'unzip') {
    let destArg: string | null = null;
    const positional: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const tok = args[i];
      if ((cmd === 'tar' && tok === '-C') || (cmd === 'unzip' && tok === '-d')) {
        destArg = args[i + 1] ?? null;
        i += 1;
      } else if (cmd === 'tar' && tok.startsWith('-C') && tok.length > 2) {
        destArg = tok.slice(2);
      } else if (!tok.startsWith('-')) {
        positional.push(tok);
      }
    }
    const archiveTarget = positional[0];
    if (!archiveTarget) {
      return appendCmdLog(
        [{ kind: 'error', text: cmd === 'tar' ? 'Cú pháp: tar -xzvf <file.tar.gz> -C <thư_mục>' : 'Cú pháp: unzip <file.zip> -d <thư_mục>' }],
        {},
        'error',
        false
      );
    }
    const archiveFile = resolveFileMatch(state.files, state.cwd, archiveTarget);
    if (!archiveFile) {
      return appendCmdLog([{ kind: 'error', text: `${cmd}: ${archiveTarget}: Cannot open: No such file or directory` }], {}, 'error', false);
    }
    const extractDir = destArg ? normalizeVfsPath(state.cwd, destArg) : state.cwd;
    if (!directoryExistsInVfs(state, extractDir)) {
      return appendCmdLog(
        [{ kind: 'error', text: `${cmd}: ${extractDir}: Cannot chdir: No such file or directory (Hãy chạy "mkdir -p ${extractDir}" trước!)` }],
        {},
        'error',
        false
      );
    }
    const entries = archiveFile.archiveEntries ?? [];
    if (entries.length === 0) {
      return appendCmdLog([{ kind: 'warn', text: `${archiveFile.name}: Gói lưu trữ trống hoặc không có tệp con.` }], {}, 'tick', true, 'apt');
    }
    let nextFiles = [...state.files];
    const extractedPaths: string[] = [];
    for (const entry of entries) {
      const outPath = extractDir === '/' ? `/${entry.name}` : `${extractDir}/${entry.name}`;
      nextFiles = nextFiles.filter((f) => f.deleted || f.path !== outPath);
      nextFiles.push({
        path: outPath,
        name: entry.name,
        dir: extractDir,
        permissions: entry.permissions ?? '-rw-r--r--',
        owner: 'ubuntu',
        group: 'ubuntu',
        size: entry.size ?? formatByteSizeLabel(entry.content),
        content: entry.content,
      });
      extractedPaths.push(outPath);
    }
    return appendCmdLog(
      [{ kind: 'success', text: `[EXTRACT OK]\n${extractedPaths.map((p) => `  -> ${p}`).join('\n')}` }],
      { files: nextFiles, score: state.score + 85 },
      'hit',
      true,
      'apt'
    );
  }

  // Ownership & Group Management (chown / usermod)
  if (cmd === 'chown') {
    const recursive = args.some((a) => a === '-R' || a === '--recursive');
    const cleanArgs = args.filter((a) => !a.startsWith('-'));
    const ownerSpec = cleanArgs[0] ?? '';
    const targetArg = cleanArgs[1] ?? '';
    if (!ownerSpec || !targetArg) {
      return appendCmdLog([{ kind: 'error', text: 'Cú pháp: sudo chown -R <user>:<group> <đường_dẫn>' }], {}, 'error', false);
    }
    const [newOwner, newGroup] = ownerSpec.split(':');
    if (!newOwner) {
      return appendCmdLog([{ kind: 'error', text: 'chown: thiếu tên chủ sở hữu (vd: ubuntu:www-data)' }], {}, 'error', false);
    }
    const resolvedTarget = normalizeVfsPath(state.cwd, targetArg);
    const dirPrefix = resolvedTarget === '/' ? '/' : `${resolvedTarget}/`;
    const isDirTarget = directoryExistsInVfs(state, resolvedTarget);
    const matchedSingle = !isDirTarget ? resolveFileMatch(state.files, state.cwd, targetArg) : undefined;
    let touchedCount = 0;
    const nextFiles = state.files.map((f) => {
      if (f.deleted) return f;
      const matches = isDirTarget
        ? recursive
          ? f.path === resolvedTarget || f.dir === resolvedTarget || f.dir.startsWith(dirPrefix)
          : f.path === resolvedTarget || f.dir === resolvedTarget
        : matchedSingle?.path === f.path;
      if (!matches) return f;
      touchedCount += 1;
      return {
        ...f,
        owner: newOwner,
        group: newGroup || f.group || newOwner,
      };
    });
    if (touchedCount === 0 && !isDirTarget) {
      return appendCmdLog([{ kind: 'error', text: `chown: cannot access '${targetArg}': No such file or directory` }], {}, 'error', false);
    }
    return appendCmdLog(
      [
        {
          kind: 'success',
          text: `[CHOWN OK] Đã đổi quyền sở hữu ${resolvedTarget} thành ${newOwner}${newGroup ? `:${newGroup}` : ''} (${touchedCount} tệp cập nhật)`,
        },
      ],
      { files: nextFiles, score: state.score + 85 },
      'hit',
      true,
      'chown'
    );
  }

  if (cmd === 'usermod') {
    const hasAppend = args.some((a) => a === '-aG' || a === '-a' || a === '-Ga');
    const hasGroupFlag = args.some((a) => a === '-aG' || a === '-G' || a === '-Ga');
    const cleanArgs = args.filter((a) => !a.startsWith('-'));
    const groupName = cleanArgs[0] ?? '';
    const userName = cleanArgs[1] ?? 'ubuntu';
    if (!hasGroupFlag || !groupName) {
      return appendCmdLog([{ kind: 'error', text: 'Cú pháp: sudo usermod -aG <nhóm> <user> (vd: sudo usermod -aG docker ubuntu)' }], {}, 'error', false);
    }
    if (!hasAppend) {
      return appendCmdLog(
        [{ kind: 'error', text: `Cảnh báo: Thiếu cờ "-a" (append)! Hãy dùng "sudo usermod -aG ${groupName} ${userName}" để không làm mất nhóm sudo cũ.` }],
        {},
        'error',
        false
      );
    }
    if (userName !== 'ubuntu') {
      return appendCmdLog([{ kind: 'error', text: `usermod: user '${userName}' does not exist` }], {}, 'error', false);
    }
    const nextGroups = state.userGroups.includes(groupName) ? state.userGroups : [...state.userGroups, groupName];
    return appendCmdLog(
      [{ kind: 'success', text: `[USERMOD OK] Đã thêm "${userName}" vào nhóm "${groupName}" (groups: ${nextGroups.join(', ')})` }],
      { userGroups: nextGroups, score: state.score + 85 },
      'hit',
      true,
      'chown'
    );
  }

  // SSH Keygen, SCP & Remote SSH
  if (cmd === 'ssh-keygen') {
    const sshDir = '/home/ubuntu/.ssh';
    const nextDirs = state.directories.includes(sshDir)
      ? state.directories
      : [...state.directories, sshDir].sort();
    const privPath = `${sshDir}/id_ed25519`;
    const pubPath = `${sshDir}/id_ed25519.pub`;
    let nextFiles = state.files.filter((f) => f.deleted || (f.path !== privPath && f.path !== pubPath));
    nextFiles = [
      ...nextFiles,
      {
        path: privPath,
        name: 'id_ed25519',
        dir: sshDir,
        permissions: '-rw-------',
        owner: 'ubuntu',
        group: 'ubuntu',
        size: '411B',
        content: '-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQ==\n-----END OPENSSH PRIVATE KEY-----',
      },
      {
        path: pubPath,
        name: 'id_ed25519.pub',
        dir: sshDir,
        permissions: '-rw-r--r--',
        owner: 'ubuntu',
        group: 'ubuntu',
        size: '98B',
        content: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOpsProdCluster2025 ubuntu@prod-node',
      },
    ];
    return appendCmdLog(
      [
        {
          kind: 'success',
          text:
            `Generating public/private ed25519 key pair.\nYour identification has been saved in ${privPath}\nYour public key has been saved in ${pubPath}\nSHA256:9xProdKeyEd25519Verified ubuntu@prod-node`,
        },
      ],
      { directories: nextDirs, files: nextFiles, sshKeyGenerated: true, score: state.score + 85 },
      'hit',
      true,
      'ssh'
    );
  }

  if (cmd === 'scp' || cmd === 'ssh') {
    if (def.requireChmod600 && !state.sshKeyHardened) {
      const keyName = def.requireChmod600.split('/').pop() ?? 'bastion.pem';
      return appendCmdLog(
        [
          {
            kind: 'error',
            text:
              `@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\n@         WARNING: UNPROTECTED PRIVATE KEY FILE!          @\n@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\nPermissions 0644 for '${def.requireChmod600}' are too open.\nHãy siết quyền khóa bằng "chmod 600 ~/.ssh/${keyName}" rồi thử lại!`,
          },
        ],
        {},
        'error',
        false
      );
    }

    if (cmd === 'ssh') {
      const targetHost = args.find((a) => !a.startsWith('-')) ?? 'ubuntu@10.42.0.50';
      return appendCmdLog(
        [{ kind: 'success', text: `[SSH] Xác thực khóa Ed25519 thành công tới ${targetHost} (connection verified).` }],
        { score: state.score + 55 },
        'hit',
        true,
        'ssh'
      );
    }

    const cleanScpArgs: string[] = [];
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-i' || args[i] === '-P') {
        i += 1;
        continue;
      }
      if (!args[i].startsWith('-')) {
        cleanScpArgs.push(args[i]);
      }
    }
    const srcArg = cleanScpArgs[0] ?? '';
    const dstArg = cleanScpArgs[1] ?? '';
    if (!srcArg || !dstArg) {
      return appendCmdLog([{ kind: 'error', text: 'Cú pháp: scp <tệp_nguồn> <user@host:đích>' }], {}, 'error', false);
    }
    const srcFile = resolveFileMatch(state.files, state.cwd, srcArg);
    if (!srcFile) {
      return appendCmdLog([{ kind: 'error', text: `scp: ${srcArg}: No such file or directory` }], {}, 'error', false);
    }
    return appendCmdLog(
      [{ kind: 'success', text: `${srcFile.name}                                  100%  ${srcFile.size}   2.4MB/s   00:00\n[SCP OK] Đã truyền ${srcFile.name} tới ${dstArg}!` }],
      { scpTransferred: true, score: state.score + 90 },
      'link',
      true,
      'ssh'
    );
  }

  // Domain 6: Web Server & Deployment
  if (cmd === 'nginx') {
    if (def.validateNginxConfigPath) {
      const cfgFile = state.files.find((f) => !f.deleted && f.path === def.validateNginxConfigPath);
      if (!cfgFile) {
        return appendCmdLog(
          [{ kind: 'error', text: `nginx: [emerg] open() "${def.validateNginxConfigPath}" failed (2: No such file)` }],
          { nginxValidated: false },
          'error',
          false
        );
      }
      const syntaxCheck = validateNginxFileText(cfgFile.content);
      if (!syntaxCheck.ok) {
        return appendCmdLog([{ kind: 'error', text: syntaxCheck.err }], { nginxValidated: false }, 'error', false);
      }
      if (syntaxCheck.hasWrongPortWarning || !checkFileEditRequirements(state.files, def.requireFileEdits)) {
        return appendCmdLog(
          [
            {
              kind: 'warn',
              text:
                'nginx: configuration syntax is ok, NHƯNG proxy_pass vẫn đang trỏ cổng 9999 (App thật chạy ở :3000)!\nHãy mở "nano app.conf" để sửa thành "proxy_pass http://127.0.0.1:3000;".',
            },
          ],
          { nginxValidated: false },
          'hit',
          true,
          'nginx'
        );
      }
    }
    return appendCmdLog(
      [{ kind: 'success', text: 'nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful' }],
      { nginxValidated: true, score: state.score + 75 },
      'hit',
      true,
      'nginx'
    );
  }
  if (cmd === 'curl') {
    const fileEditsBroken = Boolean(def.requireFileEdits && !checkFileEditRequirements(state.files, def.requireFileEdits));
    const out =
      def.requireNginxValidate && (!state.nginxValidated || fileEditsBroken)
        ? 'HTTP/1.1 502 Bad Gateway\nServer: nginx/1.24.0 (Gợi ý: sửa cấu hình qua "nano app.conf", chạy "nginx -t" & "systemctl reload nginx")'
        : `HTTP/1.1 200 OK\nServer: nginx/1.24.0\nX-Deploy-Verify: ${def.targetToken}`;
    return appendCmdLog([{ kind: fileEditsBroken ? 'warn' : 'success', text: out }], { score: state.score + 45 }, 'hit', true, 'curl');
  }
  if (cmd === 'git') {
    const sub = (args[0] ?? '').toLowerCase();
    if (!['pull', 'status', 'log', 'checkout', 'fetch'].includes(sub)) {
      return appendCmdLog(
        [{ kind: 'error', text: `git: '${sub || '(empty)'}' không hợp lệ. Dùng: git status | git pull | git log | git checkout` }],
        {},
        'error',
        false
      );
    }
    if (sub === 'status') {
      return appendCmdLog([{ kind: 'info', text: 'On branch main\nYour branch is behind origin/main by 1 commit.' }], { score: state.score + 20 }, 'hit', true, 'curl');
    }
    if (sub === 'log') {
      return appendCmdLog([{ kind: 'info', text: 'commit 99d04e (origin/main) fix: hotfix release.env\ncommit a1f82c (HEAD) chore: bump config' }], { score: state.score + 20 }, 'hit', true, 'curl');
    }
    return appendCmdLog(
      [{ kind: 'success', text: 'remote: Enumerating objects: 14, done.\nUpdating a1f82c..99d04e\nFast-forward -> hotfix release.env applied!' }],
      { score: state.score + 55 },
      'hit',
      true,
      'curl'
    );
  }
  if (cmd === 'pm2') {
    const sub = (args[0] ?? 'status').toLowerCase();
    if (sub === 'restart' || sub === 'reload') {
      return appendCmdLog(
        [{ kind: 'success', text: `[PM2] Process app restarted cleanly (online · v2.4.1)` }],
        { pm2Restarted: true, score: state.score + 85 },
        'link',
        true,
        'curl'
      );
    }
    return appendCmdLog(
      [{ kind: 'info', text: `┌────┬─────┬────────┬────────┐\n│ id │ app │ status │ memory │\n│ 0  │ app │ online │ 64.2mb │\n└────┴─────┴────────┴────────┘` }],
      { score: state.score + 40 },
      'hit',
      true,
      'curl'
    );
  }

  // Domain 7: Security UFW (status / allow / deny)
  if (cmd === 'ufw') {
    const sub = (args[0] ?? 'status').toLowerCase();
    if (sub === 'allow' || sub === 'deny') {
      const targetStr = args.slice(1).join(' ').trim();
      if (!targetStr) {
        return appendCmdLog([{ kind: 'error', text: `Cú pháp: ufw ${sub} <cổng|from <IP>>` }], {}, 'error', false);
      }
      const action = sub === 'allow' ? 'ALLOW      ' : 'DENY       ';
      const ruleText = targetStr.startsWith('from ')
        ? `Anywhere                   ${action} ${targetStr.replace(/^from\s+/, '')}`
        : `${targetStr.padEnd(26, ' ')} ${action} Anywhere`;
      const nextRules = state.ufwRules.includes(ruleText) ? state.ufwRules : [...state.ufwRules, ruleText];
      const blockedAttacker = sub === 'deny' && (targetStr.includes('185.220.101.9') || targetStr.includes('22'));

      // Real Ubuntu UFW allow <port> also unlocks matching incident ports!
      const portMatch = targetStr.match(/(\d+)/);
      const portNum = portMatch ? Number(portMatch[1]) : -1;
      const portIdx = sub === 'allow' && portNum > 0 ? state.ports.findIndex((p) => p.port === portNum) : -1;
      const nextPorts = portIdx !== -1 ? state.ports.map((p, i) => (i === portIdx ? { ...p, bypassed: true } : p)) : state.ports;
      const openedIncidentPort = portIdx !== -1;

      return appendCmdLog(
        [
          {
            kind: 'success',
            text: openedIncidentPort
              ? `Rule added (ALLOW ${targetStr}) — Đã mở cổng ${portNum} trên tường lửa! Giờ nối mạch bằng "link ${portNum}".`
              : `Rule added (${sub.toUpperCase()} ${targetStr})`,
          },
        ],
        {
          ufwRules: nextRules,
          ports: nextPorts,
          ufwHardened: state.ufwHardened || blockedAttacker,
          score: state.score + (blockedAttacker || openedIncidentPort ? 85 : 35),
        },
        openedIncidentPort ? 'link' : 'hit',
        true,
        openedIncidentPort ? 'ss' : 'ufw'
      );
    }
    return appendCmdLog(
      [{ kind: 'info', text: `Status: active\nTo                         Action      From\n--                         ------      ----\n${state.ufwRules.join('\n')}` }],
      { score: state.score + 35 },
      'hit',
      true,
      'ufw'
    );
  }

  // Domain 8: DevOps & Cloud (kubectl & terraform)
  if (cmd === 'kubectl') {
    const sub = (args[0] ?? 'get').toLowerCase();
    if (sub === 'get') {
      const rows = state.k8sPods.map((p) => `${p.name.padEnd(14)} ${p.ready.padEnd(7)} ${p.status.padEnd(18)} ${p.restarts}`);
      return appendCmdLog([{ kind: 'info', text: `NAME           READY   STATUS             RESTARTS\n${rows.join('\n')}` }], { score: state.score + 35 }, 'hit', true, 'kubectl');
    }
    if (sub === 'logs') {
      const pName = args[1] ?? state.k8sPods[0]?.name ?? '';
      const pod = state.k8sPods.find((p) => p.name.includes(pName));
      return appendCmdLog([{ kind: 'success', text: pod ? pod.logs : 'No logs found.' }], { score: state.score + 60 }, 'hit', true, 'kubectl');
    }
    if (sub === 'scale') {
      const targetArg = args.slice(1).join(' ').trim();
      const repMatch = targetArg.match(/--replicas=(\d+)/);
      const hasValidTarget = targetArg.includes('deploy') || targetArg.includes('edge') || targetArg.includes('api');
      if (!hasValidTarget && !repMatch) {
        return appendCmdLog(
          [{ kind: 'error', text: 'Cú pháp: kubectl scale deployment/<tên> --replicas=<số>' }],
          {},
          'error',
          false
        );
      }
      const replicas = repMatch ? Math.max(1, Number(repMatch[1])) : 3;
      const nextPods = state.k8sPods.map((p) => ({ ...p, ready: `${replicas}/${replicas}`, status: 'Running' as const }));
      return appendCmdLog(
        [{ kind: 'success', text: `deployment.apps/edge-api scaled to ${replicas} replicas · All Pods Running (${replicas}/${replicas})!` }],
        { k8sPods: nextPods, k8sScaled: true, score: state.score + 90 },
        'link',
        true,
        'kubectl'
      );
    }
  }

  if (cmd === 'terraform') {
    const sub = (args[0] ?? '').toLowerCase();
    if (!['init', 'plan', 'apply', 'validate'].includes(sub)) {
      return appendCmdLog(
        [{ kind: 'error', text: `terraform: '${sub || '(empty)'}' không hợp lệ. Dùng: terraform init | plan | apply` }],
        {},
        'error',
        false
      );
    }
    if (sub === 'init') {
      return appendCmdLog([{ kind: 'info', text: 'Terraform has been successfully initialized!' }], { score: state.score + 25 }, 'hit', true, 'terraform');
    }
    if (sub === 'plan') {
      return appendCmdLog([{ kind: 'info', text: 'Plan: 4 to add, 0 to change, 0 to destroy.' }], { score: state.score + 30 }, 'hit', true, 'terraform');
    }
    return appendCmdLog(
      [{ kind: 'success', text: 'Apply complete! Resources: 4 added, 0 changed, 0 destroyed.\nOutputs: cloud_cluster_ready = true' }],
      { terraformApplied: true, score: state.score + 95 },
      'link',
      true,
      'terraform'
    );
  }

  if (cmd === 'ps') {
    const header = 'PID   USER     %CPU  %MEM  COMMAND';
    const rows = state.processes.filter((p) => !p.killed).map((p) => `${String(p.pid).padEnd(6)}${p.user.padEnd(9)}${p.cpu.padEnd(6)}${p.mem.padEnd(6)}${p.command}${p.isThreat ? '  <-- [CẢNH BÁO!]' : ''}`);
    return appendCmdLog([{ kind: 'info', text: [header, ...rows].join('\n') }], { inspectedProcesses: true, score: state.score + 25 }, 'hit', true, 'ps');
  }

  if (cmd === 'kill') {
    const pidArg = args.find((a) => /^\d+$/.test(a));
    const pidNum = pidArg ? Number(pidArg) : -1;
    const procIdx = state.processes.findIndex((p) => p.pid === pidNum && !p.killed);
    if (procIdx === -1) {
      return appendCmdLog([{ kind: 'error', text: `bash: kill: Không thấy PID ${pidArg ?? ''} (Thử gõ "ps aux" để xem danh sách PID)` }], {}, 'error', false);
    }
    const proc = state.processes[procIdx];
    const nextProcs = state.processes.map((p, i) => (i === procIdx ? { ...p, killed: true } : p));
    return appendCmdLog(
      [{ kind: proc.isThreat ? 'success' : 'warn', text: proc.isThreat ? `[SIGKILL OK] Đã ngắt PID ${pidNum}! Tải hệ thống giảm mạnh.` : `Đã tắt PID ${pidNum}.` }],
      { processes: nextProcs, tracePercent: Math.max(0, state.tracePercent - (proc.isThreat ? 14 : 0)), score: state.score + (proc.isThreat ? 95 : 15) },
      'kill',
      true,
      'kill'
    );
  }

  if (cmd === 'chmod') {
    const modeArg = args[0] ?? '';
    const fileArg = args[1] ?? args[0];
    const file = resolveFileMatch(state.files, state.cwd, fileArg);
    if (!file) {
      return appendCmdLog([{ kind: 'error', text: 'Cú pháp: chmod +x <file> hoặc chmod 600 id_rsa' }], {}, 'error', false);
    }
    if (modeArg === '600') {
      const nextFiles = state.files.map((f) => (f.path === file.path ? { ...f, permissions: '-rw-------' } : f));
      const hardenedTarget = Boolean(def.requireChmod600 && file.path === def.requireChmod600);
      return appendCmdLog(
        [{ kind: 'success', text: `[SSH HARDENED] Đã đặt quyền an toàn 600 (-rw-------) cho ${file.name}!` }],
        { files: nextFiles, sshKeyHardened: state.sshKeyHardened || hardenedTarget, score: state.score + 75 },
        'hit',
        true,
        'ufw'
      );
    }
    const nextFiles = state.files.map((f) => (f.path === file.path ? { ...f, executable: true, permissions: '-rwxr-xr-x' } : f));
    return appendCmdLog(
      [{ kind: 'success', text: `[CHMOD +X OK] ${file.name}: -rwxr-xr-x. Giờ chạy "./${file.name}"!` }],
      { files: nextFiles, score: state.score + 55 },
      'hit',
      true,
      'chmod'
    );
  }

  if (cmd.startsWith('./') || cmd === 'bash' || cmd === 'sh') {
    const scriptName = cmd.startsWith('./') ? cmd.slice(2) : (args[0] ?? '');
    const file = resolveFileMatch(state.files, state.cwd, scriptName);
    if (!file) return appendCmdLog([{ kind: 'error', text: `bash: ./${scriptName}: Không tìm thấy tệp` }], {}, 'error', false);
    if (!file.executable) {
      return appendCmdLog([{ kind: 'error', text: `Permission denied! Gõ "chmod +x ${file.name}" trước.` }], {}, 'error', false);
    }
    return appendCmdLog([{ kind: 'noise', text: file.execOutput ?? file.content }], { executedScript: true, score: state.score + 85 }, 'hit', true, 'chmod');
  }

  if (cmd === 'scan' || cmd === 'ss' || cmd === 'nmap') {
    if (state.ports.length === 0) {
      return appendCmdLog([{ kind: 'info', text: 'PORT 22/tcp OPEN ssh' }], { scannedPorts: true }, 'hit', true, 'ss');
    }
    const rows = state.ports.map((p) => `${p.proto.padEnd(7)}${String(p.port).padEnd(8)}${(p.bypassed ? 'ALLOW' : p.state).padEnd(8)}${p.service.padEnd(15)}${p.note}`);
    return appendCmdLog([{ kind: 'info', text: `PROTO  PORT    STATE   SERVICE        GHI CHÚ\n${rows.join('\n')}` }], { scannedPorts: true, score: state.score + 35 }, 'hit', true, 'ss');
  }

  if (cmd === 'bypass') {
    const portArg = args.find((a) => /^\d+$/.test(a));
    const portNum = portArg ? Number(portArg) : -1;
    const portIdx = state.ports.findIndex((p) => p.port === portNum);
    if (portIdx === -1) return appendCmdLog([{ kind: 'error', text: `Không thấy cổng ${portArg ?? ''}.` }], {}, 'error', false);
    const nextPorts = state.ports.map((p, i) => (i === portIdx ? { ...p, bypassed: true } : p));
    return appendCmdLog(
      [{ kind: 'success', text: `[PORT OK] Đã mở thông cổng ${portNum} (tương đương "ufw allow ${portNum}")! Hãy nối mạch "link ${portNum}".` }],
      { ports: nextPorts, score: state.score + 85 },
      'link',
      true,
      'ss'
    );
  }

  if (cmd === 'link' || cmd === 'connect' || cmd === 'bridge') {
    const target = args[0] ?? '';
    return toggleAsciiBridgeNode(
      { ...state, commandHistory: nextHistory, commandsExecuted: state.commandsExecuted + 1, logs: [...state.logs, { id: nextLogId(), kind: 'cmd', text: promptEcho }] },
      target
    );
  }

  if (cmd === 'systemctl' || cmd === 'journalctl' || cmd === 'service') {
    if (cmd === 'journalctl') {
      const uIdx = args.indexOf('-u');
      const svc =
        uIdx !== -1
          ? (args[uIdx + 1] ?? def.requireJournalctlInspect ?? 'nginx')
          : (args.find((a) => !a.startsWith('-')) ?? def.requireJournalctlInspect ?? 'nginx');
      const logFile = state.files.find((f) => !f.deleted && f.path === `/var/log/${svc}.log`);
      const matchedJournal = Boolean(def.requireJournalctlInspect && svc.includes(def.requireJournalctlInspect));
      const threatAlive = state.processes.some((p) => p.isThreat && !p.killed);
      const output = logFile
        ? `-- Journal begins at Ubuntu 24.04 boot --\n${logFile.content}`
        : threatAlive
          ? `● ${svc}.service — FAILED (Treo bởi tiến trình đang chạy ngầm)`
          : `● ${svc}.service — ${state.restartedService ? 'ACTIVE' : 'READY'}`;
      return appendCmdLog(
        [{ kind: logFile ? 'success' : threatAlive ? 'warn' : 'success', text: output }],
        {
          journalInspected: state.journalInspected || matchedJournal,
          score: state.score + (matchedJournal ? 75 : 25),
        },
        'hit',
        true,
        matchedJournal ? 'ssh' : 'systemctl'
      );
    }

    const sub = cmd === 'service' ? (args[1] ?? 'status').toLowerCase() : (args[0] ?? 'status').toLowerCase();
    const svc = cmd === 'service' ? (args[0] ?? def.requireServiceRestart ?? 'nginx') : (args[1] ?? def.requireServiceRestart ?? 'nginx');
    if (sub === 'status') {
      const threatAlive = state.processes.some((p) => p.isThreat && !p.killed);
      return appendCmdLog(
        [{ kind: threatAlive ? 'warn' : 'success', text: threatAlive ? `● ${svc}.service — FAILED (Treo bởi tiến trình đang chạy ngầm)` : `● ${svc}.service — ${state.restartedService ? 'ACTIVE' : 'READY'}` }],
        { score: state.score + 20 },
        'hit',
        true,
        'systemctl'
      );
    }
    if (sub === 'reload' && svc.includes('nginx')) {
      if (def.validateNginxConfigPath) {
        const cfgFile = state.files.find((f) => !f.deleted && f.path === def.validateNginxConfigPath);
        const syntaxCheck = cfgFile ? validateNginxFileText(cfgFile.content) : { ok: false as const, err: 'Không tìm thấy app.conf' };
        if (!syntaxCheck.ok) {
          return appendCmdLog(
            [{ kind: 'error', text: `Job for nginx.service failed! Lỗi cú pháp:\n${syntaxCheck.err}` }],
            { nginxValidated: false },
            'error',
            false
          );
        }
        if (syntaxCheck.hasWrongPortWarning || !checkFileEditRequirements(state.files, def.requireFileEdits)) {
          return appendCmdLog(
            [{ kind: 'error', text: 'nginx reload: file app.conf vẫn còn cổng sai 9999! Hãy sửa thành "proxy_pass http://127.0.0.1:3000;" bằng "nano app.conf".' }],
            { nginxValidated: false },
            'error',
            false
          );
        }
      }
      return appendCmdLog(
        [{ kind: 'success', text: `[NGINX RELOADED] Cấu hình mới đã áp dụng không downtime!` }],
        { nginxValidated: true, score: state.score + 85 },
        'hit',
        true,
        'nginx'
      );
    }
    if (sub === 'restart' || sub === 'start') {
      const threatAlive = state.processes.some((p) => p.isThreat && !p.killed);
      if (threatAlive) {
        return appendCmdLog([{ kind: 'error', text: `[SYSTEMD LOCK] Hãy kiểm tra "ps aux" và ngắt tiến trình treo ("kill -9 709") trước!` }], {}, 'error', false);
      }
      return appendCmdLog(
        [{ kind: 'success', text: `[SYSTEMD ACTIVE] ${svc} đã khởi động lại thành công!` }],
        { restartedService: true, score: state.score + 90 },
        'hit',
        true,
        'systemctl'
      );
    }
  }

  if (
    cmd === 'verify' ||
    cmd === 'crack' ||
    cmd === 'submit' ||
    cmd === 'unlock' ||
    trimmed.toUpperCase() === def.targetToken
  ) {
    const submitted = (trimmed.toUpperCase() === def.targetToken ? trimmed : args[0] ?? '').trim().toUpperCase();
    if (submitted !== def.targetToken) {
      return appendCmdLog(
        [{ kind: 'error', text: `[CHƯA ĐÚNG MÃ] "${submitted}" chưa khớp! Hãy đọc lại dòng log có chứa [${def.targetToken.slice(0, 3)}...].` }],
        mode === 'practice' ? {} : { tracePercent: Math.min(100, state.tracePercent + 2) },
        'error',
        false
      );
    }
    if (def.requireAptPackages && def.requireAptPackages.some((pkg) => !state.installedPackages.includes(pkg))) {
      return appendCmdLog([{ kind: 'warn', text: 'Hãy "sudo apt update && sudo apt install ..." trước!' }], {}, 'error', false);
    }
    if (def.requireDirectories && def.requireDirectories.some((d) => !state.directories.includes(d))) {
      return appendCmdLog([{ kind: 'warn', text: 'Hãy tạo thư mục bằng "mkdir -p ..." trước!' }], {}, 'error', false);
    }
    if (def.requireExtractedPaths && def.requireExtractedPaths.some((p) => !state.files.some((f) => !f.deleted && f.path === p))) {
      return appendCmdLog([{ kind: 'warn', text: 'Hãy giải nén gói .tar.gz bằng "tar -xzvf ..." trước!' }], {}, 'error', false);
    }
    if (def.requireExecFile && !state.executedScript) {
      return appendCmdLog([{ kind: 'warn', text: 'Hãy chạy script ("chmod +x ... && ./...") trước!' }], {}, 'error', false);
    }
    if (def.requireServiceRestart && !state.restartedService) {
      return appendCmdLog([{ kind: 'warn', text: `Hãy "systemctl restart ${def.requireServiceRestart}" trước!` }], {}, 'error', false);
    }
    if (def.requireDockerInspectOrRestart && !state.dockerHandled) {
      return appendCmdLog([{ kind: 'warn', text: `Hãy "docker restart ${def.requireDockerInspectOrRestart}" trước!` }], {}, 'error', false);
    }
    if (def.requireFileEdits && !checkFileEditRequirements(state.files, def.requireFileEdits)) {
      return appendCmdLog([{ kind: 'warn', text: `Hãy mở "nano ..." để sửa file cấu hình trước!` }], {}, 'error', false);
    }
    if (def.requireNginxValidate && !state.nginxValidated) {
      return appendCmdLog([{ kind: 'warn', text: 'Hãy kiểm tra "nginx -t" hoặc "systemctl reload nginx" trước!' }], {}, 'error', false);
    }
    if (def.requireOwnership) {
      const targetFile = state.files.find((f) => !f.deleted && f.path === def.requireOwnership!.path);
      if (!targetFile || targetFile.owner !== def.requireOwnership.owner || (def.requireOwnership.group && targetFile.group !== def.requireOwnership.group)) {
        return appendCmdLog([{ kind: 'warn', text: 'Hãy đổi quyền sở hữu bằng "sudo chown -R ..." trước!' }], {}, 'error', false);
      }
    }
    if (def.requireUserGroup && !state.userGroups.includes(def.requireUserGroup)) {
      return appendCmdLog([{ kind: 'warn', text: `Hãy thêm nhóm ${def.requireUserGroup} bằng "sudo usermod -aG ${def.requireUserGroup} ubuntu" trước!` }], {}, 'error', false);
    }
    if (def.requireSshKeygen && !state.sshKeyGenerated) {
      return appendCmdLog([{ kind: 'warn', text: 'Hãy tạo khóa SSH bằng "ssh-keygen -t ed25519" trước!' }], {}, 'error', false);
    }
    if (def.requireChmod600 && !state.sshKeyHardened) {
      return appendCmdLog([{ kind: 'warn', text: 'Hãy siết quyền khóa SSH bằng "chmod 600 ..." trước!' }], {}, 'error', false);
    }
    if (def.requireScpTransferred && !state.scpTransferred) {
      return appendCmdLog([{ kind: 'warn', text: 'Hãy truyền tệp qua "scp ..." trước!' }], {}, 'error', false);
    }
    if (def.requireJournalctlInspect && !state.journalInspected) {
      return appendCmdLog([{ kind: 'warn', text: `Hãy kiểm tra "journalctl -u ${def.requireJournalctlInspect}" trước!` }], {}, 'error', false);
    }
    if (def.requireK8sScale && !state.k8sScaled) {
      return appendCmdLog([{ kind: 'warn', text: 'Hãy chạy "kubectl scale --replicas=3" trước!' }], {}, 'error', false);
    }
    if (def.requireTerraformApply && !state.terraformApplied) {
      return appendCmdLog([{ kind: 'warn', text: 'Hãy chạy "terraform apply" trước!' }], {}, 'error', false);
    }

    const updated: MissionRuntimeState = { ...state, crackedToken: true, score: state.score + 120 };
    const nextCheck = getMissionObjectives(updated);
    return appendCmdLog(
      [{ kind: 'success', text: nextCheck.allComplete ? `[HOÀN THÀNH] Đã xác nhận & xử lý xong bài ${def.id} (${def.codeName})!` : `[VERIFY OK] Tuyệt vời! Hãy làm nốt bước còn lại ở bảng mục tiêu bên phải.` }],
      { crackedToken: true, score: state.score + 120 },
      'hit',
      true
    );
  }

  const typoHint = suggestTypoCorrection(cmd);
  return appendCmdLog(
    [{ kind: 'error', text: typoHint ? `Có phải bạn định gõ "${typoHint}"?` : `bash: ${cmd}: không nhận diện được lệnh — Gõ "help" hoặc "man" để xem hướng dẫn chi tiết.` }],
    {},
    'error',
    false
  );
}

export function getAutocompleteSuggestion(
  input: string,
  state: MissionRuntimeState
): string | null {
  const clean = input.trimStart();
  if (!clean) return null;

  const def = LINUX_MISSIONS[state.missionIndex];
  const candidates = new Set<string>([
    ...def.quickCommands,
    'ls -la',
    'whoami',
    'id',
    'groups',
    'free -h',
    'uptime',
    'uname -a',
    'du -sh',
    'df -h',
    'ps aux',
    'ss -tulpn',
    'docker ps',
    'nginx -t',
    'systemctl reload nginx',
    'ufw status',
    'sudo apt update',
    'sudo apt install jq',
    'mkdir -p /var/www/app',
    'tar -xzvf release-v2.tar.gz -C /var/www/app',
    'sudo chown -R ubuntu:www-data /var/www/html/uploads',
    'sudo usermod -aG docker ubuntu',
    'ssh-keygen -t ed25519',
    'chmod 600 ~/.ssh/bastion.pem',
    'scp deploy.env ubuntu@10.42.0.50:/srv/app/.env',
    'journalctl -u web-api',
    'kubectl get pods',
    'terraform apply',
    'history',
    'man ls',
    'help',
    ...state.files.filter((f) => !f.deleted).map((f) => `cat ${f.name}`),
    ...state.files.filter((f) => !f.deleted).map((f) => `nano ${f.name}`),
    ...state.processes.filter((p) => !p.killed).map((p) => `kill -9 ${p.pid}`),
    ...state.ports.map((p) => `ufw allow ${p.port}`),
    ...state.ports.map((p) => `bypass -p ${p.port}`),
    ...state.bridges.filter((b) => !b.connected).map((b) => `link ${b.port}`),
  ]);

  const lower = clean.toLowerCase();
  for (const cand of candidates) {
    if (cand.toLowerCase().startsWith(lower) && cand.toLowerCase() !== lower) {
      return cand;
    }
  }
  return null;
}

export type ServerTopologyNodeStatus = 'nominal' | 'degraded' | 'critical';

export interface ServerTopologyNode {
  id: 'ingress_fw' | 'network_edge' | 'host_kernel' | 'service_runtime' | 'storage_vault';
  label: string;
  sublabel: string;
  status: ServerTopologyNodeStatus;
  metricText: string;
  inspectCmd: string;
}

export interface ServerTelemetrySnapshot {
  cpuPct: number;
  ramPct: number;
  diskPct: number;
  securityScore: number;
  overallHealth: 'HEALTHY' | 'DEGRADED' | 'CRITICAL';
  nodes: ServerTopologyNode[];
}

export function computeServerTelemetrySnapshot(
  state: MissionRuntimeState
): ServerTelemetrySnapshot {
  const def = LINUX_MISSIONS[state.missionIndex] ?? LINUX_MISSIONS[0];
  const aliveThreats = state.processes.filter((p) => !p.killed && p.isThreat).length;
  const unbypassedVulns = state.ports.filter((p) => !p.bypassed).length;
  const openBridgesLeft = state.bridges.filter((b) => !b.connected).length;
  const failingPods = state.k8sPods.filter((p) => p.status !== 'Running').length;
  const unRestartedContainers = state.containers.filter((c) => !c.restarted).length;

  const cpuPct = Math.min(
    99,
    Math.max(
      14,
      Math.round(
        18 +
          aliveThreats * 26 +
          failingPods * 18 +
          (def.requireNginxValidate && !state.nginxValidated ? 14 : 0) +
          (def.requireServiceRestart && !state.restartedService ? 12 : 0) +
          (state.tracePercent * 0.14)
      )
    )
  );

  const ramPct = Math.min(
    98,
    Math.max(
      22,
      Math.round(
        26 +
          aliveThreats * 18 +
          unRestartedContainers * 19 +
          failingPods * 16 +
          (def.requirePm2Restart && !state.pm2Restarted ? 18 : 0)
      )
    )
  );

  const diskPct = state.diskUsagePct;

  let penalties = 0;
  if (aliveThreats > 0) penalties += aliveThreats * 14;
  if (unbypassedVulns > 0) penalties += unbypassedVulns * 12;
  if (openBridgesLeft > 0) penalties += openBridgesLeft * 10;
  if (def.requireUfwHarden && !state.ufwHardened) penalties += 22;
  if (def.requireChmod600 && !state.sshKeyHardened) penalties += 18;
  if (def.requireSafeEnvVar && !state.safeEnvSet) penalties += 14;
  if (def.requireJunkClean && !state.cleanedJunk) penalties += 14;
  if (def.requireDockerInspectOrRestart && !state.dockerHandled) penalties += 16;
  if (def.requireNginxValidate && !state.nginxValidated) penalties += 14;
  if (def.requireFileEdits && !checkFileEditRequirements(state.files, def.requireFileEdits)) penalties += 18;
  if (def.requireAptPackages && def.requireAptPackages.some((pkg) => !state.installedPackages.includes(pkg))) penalties += 14;
  if (def.requireDirectories && def.requireDirectories.some((d) => !state.directories.includes(d))) penalties += 12;
  if (def.requireExtractedPaths && def.requireExtractedPaths.some((p) => !state.files.some((f) => !f.deleted && f.path === p))) penalties += 14;
  if (def.requireOwnership) {
    const tf = state.files.find((f) => !f.deleted && f.path === def.requireOwnership!.path);
    if (!tf || tf.owner !== def.requireOwnership.owner || (def.requireOwnership.group && tf.group !== def.requireOwnership.group)) {
      penalties += 18;
    }
  }
  if (def.requireUserGroup && !state.userGroups.includes(def.requireUserGroup)) penalties += 14;
  if (def.requireSshKeygen && !state.sshKeyGenerated) penalties += 14;
  if (def.requireScpTransferred && !state.scpTransferred) penalties += 14;
  if (def.requireJournalctlInspect && !state.journalInspected) penalties += 12;
  if (def.requireK8sScale && !state.k8sScaled) penalties += 16;
  if (def.requireTerraformApply && !state.terraformApplied) penalties += 16;
  if (def.requireTokenVerify && !state.crackedToken) penalties += 15;

  const securityScore = Math.max(8, Math.min(100, 100 - penalties));

  const ownershipPending = Boolean(
    def.requireOwnership &&
      (() => {
        const tf = state.files.find((f) => !f.deleted && f.path === def.requireOwnership!.path);
        return !tf || tf.owner !== def.requireOwnership.owner || (def.requireOwnership.group && tf.group !== def.requireOwnership.group);
      })()
  );

  const fwCritical =
    (def.requireUfwHarden && !state.ufwHardened) ||
    Boolean(def.requireChmod600 && !state.sshKeyHardened) ||
    Boolean(def.requireSshKeygen && !state.sshKeyGenerated) ||
    Boolean(def.requireUserGroup && !state.userGroups.includes(def.requireUserGroup));
  const netCritical = unbypassedVulns > 0 || openBridgesLeft > 0 || Boolean(def.requireScpTransferred && !state.scpTransferred);
  const hostCritical = aliveThreats > 0 || Boolean(def.requireSafeEnvVar && !state.safeEnvSet) || ownershipPending;
  const runtimeCritical =
    failingPods > 0 ||
    (def.requireDockerInspectOrRestart !== undefined && !state.dockerHandled) ||
    (def.requireNginxValidate === true && !state.nginxValidated) ||
    Boolean(def.requireFileEdits && !checkFileEditRequirements(state.files, def.requireFileEdits)) ||
    (def.requireServiceRestart !== undefined && !state.restartedService) ||
    (def.requirePm2Restart === true && !state.pm2Restarted) ||
    (def.requireTerraformApply === true && !state.terraformApplied) ||
    Boolean(def.requireJournalctlInspect && !state.journalInspected);
  const storageCritical =
    diskPct >= 85 ||
    (def.requireJunkClean === true && !state.cleanedJunk) ||
    (def.requireExecFile !== undefined && !state.executedScript) ||
    Boolean(def.requireDirectories && def.requireDirectories.some((d) => !state.directories.includes(d))) ||
    Boolean(def.requireExtractedPaths && def.requireExtractedPaths.some((p) => !state.files.some((f) => !f.deleted && f.path === p))) ||
    Boolean(def.requireAptPackages && def.requireAptPackages.some((pkg) => !state.installedPackages.includes(pkg)));

  const serviceCmd = state.k8sPods.length > 0
    ? 'kubectl get pods'
    : state.containers.length > 0
      ? 'docker ps'
      : def.requireNginxValidate
        ? 'nginx -t'
        : def.requireJournalctlInspect
          ? `journalctl -u ${def.requireJournalctlInspect}`
          : def.requireTerraformApply
            ? 'terraform apply'
            : 'pm2 status';

  const nodes: ServerTopologyNode[] = [
    {
      id: 'ingress_fw',
      label: 'UFW & SSH',
      sublabel: fwCritical ? 'Rủi ro biên' : 'Đã khóa chặt',
      status: fwCritical ? 'critical' : state.ufwRules.length > 0 ? 'nominal' : 'degraded',
      metricText: `${state.ufwRules.length} rule`,
      inspectCmd: 'ufw status',
    },
    {
      id: 'network_edge',
      label: 'Ports & Socket',
      sublabel: netCritical ? `${unbypassedVulns + openBridgesLeft} cổng hở` : 'Mạch thông suốt',
      status: netCritical ? 'critical' : 'nominal',
      metricText: `${state.ports.length} port`,
      inspectCmd: 'ss -tulpn',
    },
    {
      id: 'host_kernel',
      label: 'Kernel & PIDs',
      sublabel: aliveThreats > 0 ? `${aliveThreats} tiến trình lạ` : 'Tiến trình sạch',
      status: aliveThreats > 0 ? 'critical' : hostCritical ? 'degraded' : 'nominal',
      metricText: `CPU ${cpuPct}%`,
      inspectCmd: 'ps aux',
    },
    {
      id: 'service_runtime',
      label: state.k8sPods.length > 0 ? 'K8s Cluster' : state.containers.length > 0 ? 'Docker Engine' : 'App Service',
      sublabel: runtimeCritical ? 'Dịch vụ suy giảm' : 'Hoạt động ổn định',
      status: runtimeCritical ? 'critical' : 'nominal',
      metricText: `RAM ${ramPct}%`,
      inspectCmd: serviceCmd,
    },
    {
      id: 'storage_vault',
      label: 'NVMe & Logs',
      sublabel: diskPct >= 85 ? 'Ổ đĩa đầy!' : 'Lưu trữ an toàn',
      status: diskPct >= 85 ? 'critical' : storageCritical ? 'degraded' : 'nominal',
      metricText: `Disk ${diskPct}%`,
      inspectCmd: diskPct >= 80 ? 'df -h' : 'ls -la',
    },
  ];

  const criticalCount = nodes.filter((n) => n.status === 'critical').length;
  const degradedCount = nodes.filter((n) => n.status === 'degraded').length;
  const overallHealth: ServerTelemetrySnapshot['overallHealth'] =
    criticalCount >= 2 || state.tracePercent >= 75
      ? 'CRITICAL'
      : criticalCount >= 1 || degradedCount >= 1
        ? 'DEGRADED'
        : 'HEALTHY';

  return {
    cpuPct,
    ramPct,
    diskPct,
    securityScore,
    overallHealth,
    nodes,
  };
}

export interface DomainMasteryItem {
  domainId: KnowledgeDomainId;
  title: string;
  shortName: string;
  color: string;
  unlockedCount: number;
  totalCount: number;
  pct: number;
}

export function computeDomainProgressSummary(unlockedKeys: readonly string[]): {
  totalUnlocked: number;
  totalCodex: number;
  pct: number;
  domains: DomainMasteryItem[];
} {
  const unlockedSet = new Set(unlockedKeys);
  const domains: DomainMasteryItem[] = KNOWLEDGE_DOMAINS.map((d) => {
    const entries = UBUNTU_CODEX.filter((c) => c.domainId === d.id);
    const unlockedCount = entries.filter((c) => unlockedSet.has(c.key)).length;
    const totalCount = entries.length;
    return {
      domainId: d.id,
      title: d.title,
      shortName: d.shortName,
      color: d.color,
      unlockedCount,
      totalCount,
      pct: totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0,
    };
  });
  const totalCodex = UBUNTU_CODEX.length;
  const totalUnlocked = domains.reduce((acc, d) => acc + d.unlockedCount, 0);
  return {
    totalUnlocked,
    totalCodex,
    pct: totalCodex > 0 ? Math.round((totalUnlocked / totalCodex) * 100) : 0,
    domains,
  };
}

