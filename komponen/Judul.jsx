import Head from "next/head";

export default function Judul({ children }) {
  return (
    <Head>
      <title>{`${children} — TugasKu`}</title>
      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    </Head>
  );
}
