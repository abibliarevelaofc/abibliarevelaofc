const mongoose = require("mongoose");

const EnqueteDesafioSchema = new mongoose.Schema(
    {
        enqueteId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Enquete",
            required: true
        },

        usuarioId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        iniciadoEm: {
            type: Date,
            default: Date.now,
            required: true
        },

        status: {
            type: String,
            enum: ["iniciado", "expirado", "respondido"],
            default: "iniciado"
        }
    },
    {
        timestamps: true
    }
);

EnqueteDesafioSchema.index(
    { enqueteId: 1, usuarioId: 1 },
    { unique: true }
);

module.exports = mongoose.model(
    "EnqueteDesafio",
    EnqueteDesafioSchema
);