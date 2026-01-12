const express = require("express");
const app = express();

// homepage end point
app.get("/", (req, res) => {
  res.send("Server bencana Jakarta hidup 🚨");
});

// news end point
app.get("/news", (req, res) => {
    const dataBencana = [
        {
            jenis: "Banjir",
            lokasi: "Jakarta Timur",
            terdampak: 1200,
            sumber: "dummy data"
        },
        {
            jenis: "Kebakaran",
            lokasi: "Jakarta Barat",
            terdampak: 45,
            sumber: "dummy data"
        }
    ];

    res.json(dataBencana);
});

    app.listen(3000, () => {
  console.log("Running at http://localhost:3000");
});
