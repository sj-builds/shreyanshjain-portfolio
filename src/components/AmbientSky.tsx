// Each cluster is a small, independently composited patch of sky.
export function AmbientSky({ paths = false }: { paths?: boolean }) {
  return (
    <div className="ambient-sky" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
      <i />
      <span className="shooting-star" />
      {paths && (
        <>
          <span className="sky-near" />
          <span className="sky-far" />
        </>
      )}
    </div>
  );
}
