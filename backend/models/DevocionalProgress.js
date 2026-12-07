
const mongoose = require("mongoose");

const DevocionalProgressSchema = new mongoose.Schema(
    {
        usuarioId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        // Identificador único de cada jornada
        semana: {
            type: String,
            required: true
        },

        // Controle da jornada individual
        dataInicio: {
            type: Date,
            default: null
        },

        ativa: {
            type: Boolean,
            default: false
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
        },

        recompensaConcedida: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

// Impede duas jornadas ativas para o mesmo usuário.
// O histórico de jornadas anteriores é preservado.
DevocionalProgressSchema.index(
    {
        usuarioId: 1,
        ativa: 1
    },
    {
        unique: true,
        partialFilterExpression: {
            ativa: true
        }
    }
);

module.exports = mongoose.model(
    "DevocionalProgress",
    DevocionalProgressSchema
);
