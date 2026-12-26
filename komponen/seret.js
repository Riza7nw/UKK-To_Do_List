// Seret dan jatuhkan tugas, dipakai papan dan kalender
export const bisaDiseret = (id) => ({
  draggable: true,
  onDragStart: (e) => {
    e.dataTransfer.setData("text/plain", id);   // titipkan ID tugas yang diseret
    e.dataTransfer.effectAllowed = "move";
    e.currentTarget.classList.add("diseret");
  },
  onDragEnd: (e) => e.currentTarget.classList.remove("diseret")
});

// jatuh(id) dijalankan saat tugasnya dilepas di tempat ini
export const tempatJatuh = (jatuh) => ({
  onDragOver: (e) => {
    e.preventDefault();   // memberi tahu browser bahwa tempat ini boleh menerima tugas
    e.currentTarget.classList.add("sasaran");
  },
  onDragLeave: (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove("sasaran");
  },
  onDrop: (e) => {
    e.preventDefault();
    e.currentTarget.classList.remove("sasaran");
    jatuh(e.dataTransfer.getData("text/plain"));
  }
});
