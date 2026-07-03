import { useState } from "react";

export default function ImageUpload({ onFileSelected }) {
  const [preview, setPreview] = useState(null);

  function handleChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    onFileSelected(file);
  }

  return (
    <div className="image-upload">
      <label className="dropzone">
        {preview ? (
          <img src={preview} alt="Selected prescription" />
        ) : (
          <>
            <span className="dropzone-title">Tap to take a photo or choose a file</span>
            <span className="dropzone-hint">JPG or PNG, clearest lighting you can manage</span>
          </>
        )}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleChange}
          hidden
        />
      </label>
    </div>
  );
}
