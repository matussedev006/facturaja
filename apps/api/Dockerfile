FROM node:18-alpine

WORKDIR /app

# Copia o package.json da API
COPY apps/api/package*.json ./

# Se não encontrar no caminho relativo acima, tenta copiar localmente
# COPY package*.json ./ 

# Instala as dependências da API
RUN npm install

# Copia o esquema do Prisma e todo o código fonte da API
COPY apps/api/prisma ./prisma/
COPY apps/api/ .

# Gera o cliente Prisma e compila o TypeScript
RUN npx prisma generate
RUN npm run build

EXPOSE 3333

CMD ["npm", "start"]