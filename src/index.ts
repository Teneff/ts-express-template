import app from "./app.ts";
export const port = Number(process.env.PORT_APP) || 3000;

app.listen(port, () => {
  console.log(`Application listening on port: ${String(port)}`);
});

export default app;
