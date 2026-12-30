export function StaticBuildNotice({ feature }: { readonly feature: string }) {
  return (
    <div className="notice">
      <strong>{feature} needs the local application.</strong>
      <p>
        This page is a static demo without a server, so it can only show the bundled museum. Install
        Git Time Museum on your computer to analyse your own repositories. Nothing is uploaded.
      </p>
      <pre>
        <code>
          {'git clone https://github.com/cumalibilgic/git-time-museum.git\ncd git-time-museum\nnpm install\nnpm run build\nnode backend/dist/main.js --allow "/path/to/your/code"'}
        </code>
      </pre>
    </div>
  );
}
