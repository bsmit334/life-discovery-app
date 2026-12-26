"use client";
import Icon from "../Icon";
import type { SavePhoto } from "@/lib/savePhotos";
import { useSavePhotos } from "./useSavePhotos";
import "./save-photos.css";

/** Saves the one photo you're looking at. */
export default function SaveOne({ photo, onMore }: { photo: SavePhoto; /** Opens the full list with this one picked. */ onMore?: () => void }) {
  const { at, ready, note, error, save } = useSavePhotos();
  return (
    <div className="sp-one">
      <div className="row">
        <button className="btn sm" disabled={!!at} onClick={() => void save([photo], photo.name)}><Icon name="download" size={14} /> {at ? "Saving..." : ready ? "Tap to save it" : "Save photo"}</button>
        {onMore && <button className="btn sm" disabled={!!at} onClick={onMore}><Icon name="grid" size={14} /> Save several</button>}
      </div>
      {note && <p className="small" role="status">{note}</p>}
      {error && <p className="error small" role="alert">{error}</p>}
    </div>
  );
}
