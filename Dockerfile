# Videoen gjøres om til H.264 uten lydspor, så den spilles i alle nettlesere og starter av seg selv.
FROM alpine:3.20 AS video
RUN apk add --no-cache ffmpeg
COPY newyear.MOV /inn.mov
RUN mkdir /ferdig \
 && ffmpeg -v error -i /inn.mov -an -vf scale=1920:-2 -c:v libx264 -preset medium -crf 24 -pix_fmt yuv420p -g 50 -movflags +faststart /ferdig/bakgrunn.mp4 \
 && ffmpeg -v error -i /ferdig/bakgrunn.mp4 -frames:v 1 -q:v 5 /ferdig/bakgrunn.jpg

FROM node:22-alpine
ENV NODE_ENV=production DATA_DIR=/data SOUND_DIR=/lyder MEDIA_DIR=/app/media PORT=2027
WORKDIR /app
COPY package.json ./
COPY shared ./shared
COPY server ./server
COPY web ./web
COPY --from=video /ferdig ./media
RUN mkdir -p /data /lyder && chown node:node /data
USER node
EXPOSE 2027
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s CMD wget -qO- http://127.0.0.1:2027/api/health || exit 1
CMD ["node", "server/server.js"]
