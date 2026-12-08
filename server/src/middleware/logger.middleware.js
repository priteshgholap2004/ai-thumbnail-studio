const logger = (req, res, next) => {
  const start = Date.now();
  const safePath = req.originalUrl ? req.originalUrl.split("?")[0] : req.url;

  res.on("finish", () => {
    const durationMs = Date.now() - start;
    console.info(
      `[${new Date().toISOString()}] requestId=${req.requestId || "-"} method=${req.method} path=${safePath} status=${res.statusCode} duration=${durationMs}ms`
    );
  });

  next();
};

export default logger;
