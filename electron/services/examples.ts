export const FRPC_EXAMPLE = `# frpc 客户端配置示例
# 文档: https://github.com/fatedier/frp

serverAddr = "127.0.0.1"
serverPort = 7000

# 可选: 身份验证
# auth.method = "token"
# auth.token = "your_token_here"

# 日志配置
log.to = "console"
log.level = "info"

# TCP 代理示例 - 将本地 8080 端口映射到远端 6000
[[proxies]]
name = "web"
type = "tcp"
localIP = "127.0.0.1"
localPort = 8080
remotePort = 6000

# HTTP 代理示例
[[proxies]]
name = "web-http"
type = "http"
localIP = "127.0.0.1"
localPort = 3000
customDomains = ["test.example.com"]
`;

export const FRPS_EXAMPLE = `# frps 服务端配置示例
# 文档: https://github.com/fatedier/frp

# 监听端口
bindPort = 7000

# 可选: 身份验证
# auth.method = "token"
# auth.token = "your_token_here"

# 日志配置
log.to = "console"
log.level = "info"

# Dashboard 面板 (可选)
# webServer.addr = "0.0.0.0"
# webServer.port = 7500
# webServer.user = "admin"
# webServer.password = "admin"
`;

export function getExampleConfig(type: 'frpc' | 'frps'): string {
  return type === 'frpc' ? FRPC_EXAMPLE : FRPS_EXAMPLE;
}
