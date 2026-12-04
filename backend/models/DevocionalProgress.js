const mongoose = require("mongoose");

const DevocionalProgressSchema = new mongoose.Schema(
    {
        usuarioId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        semana: {
            type: String,
            required: true
        },

        checkins: {
            type: [String],
            default: []
        },

        leituraSegundos: {
            type: Number,
            default: 0
        },

        participacoesMural: {
            type: Number,
            default: 0
        },

        palavraConcluida: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

DevocionalProgressSchema.index(
    {
        usuarioId: 1,
        semana: 1
    },
    {
        unique: true
    }
);

module.exports = mongoose.model(
    "DevocionalProgress",
    DevocionalProgressSchema
);