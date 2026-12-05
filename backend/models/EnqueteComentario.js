
const mongoose = require("mongoose");

const EnqueteComentarioSchema = new mongoose.Schema(
    {
        enqueteId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Enquete",
            required: true,
            index: true
        },

        usuarioId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        nome: {
            type: String,
            required: true,
            trim: true
        },

        texto: {
            type: String,
            required: true,
            trim: true,
            maxlength: 1000
        },

        // Usuários que curtiram este comentário
        curtidas: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: "User"
        }],

        // ID do comentário ao qual esta mensagem responde.
        // null significa que é um comentário principal.
        respostaA: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "EnqueteComentario",
            default: null,
            index: true
        },

        criadoEm: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

EnqueteComentarioSchema.index({
    enqueteId: 1,
    criadoEm: -1
});

module.exports = mongoose.model(
    "EnqueteComentario",
    EnqueteComentarioSchema
);
