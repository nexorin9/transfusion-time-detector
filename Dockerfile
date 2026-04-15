# 构建阶段
FROM node:20-alpine AS builder

WORKDIR /app

# 复制 package 文件
COPY package*.json ./

# 安装依赖（含 devDependencies 以便编译 TypeScript）
RUN npm ci

# 复制源码
COPY tsconfig.json ./
COPY src/ ./src/

# 编译 TypeScript
RUN npm run build

# 运行阶段
FROM node:20-alpine

WORKDIR /app

# 安装 production 依赖
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# 从 builder 复制编译产物
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/data ./data
COPY --from=builder /app/package.json ./package.json

# 创建非 root 用户
RUN addgroup -g 1001 -S nodejs && adduser -S nodeapp -u 1001
USER nodeapp

# 数据目录权限
RUN mkdir -p /app/output /app/logs && chown -R nodeapp:nodejs /app

# 默认命令
CMD ["node", "dist/index.js", "--help"]