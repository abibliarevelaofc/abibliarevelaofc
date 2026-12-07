
const mongoose = require("mongoose");

const respostaSchema = new mongoose.Schema({
    usuarioId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    nome: {
        type: String,
        required: true
    },

    foto: {
        type: String,
        default: ""
    },

    texto: {
        type: String,
        required: true,
        maxlength: 500
    },

        fixado: {
        type: Boolean,
        default: false,
        index: true
    },

    createdAt: {
        type: Date,
        default: Date.now
    }
});

const muralMessageSchema = new mongoose.Schema({
    usuarioId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },

    nome: {
        type: String,
        required: true
    },

    foto: {
        type: String,
        default: ""
    },

    tipo: {
        type: String,
        enum: ["testemunho", "oracao"],
        required: true
    },

    texto: {
        type: String,
        required: true,
        maxlength: 2000
    },

    curtidas: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }],

    respostas: [respostaSchema]

}, {
    timestamps: true
});

module.exports = mongoose.models.MuralMessage ||
    mongoose.model("MuralMessage", muralMessageSchema);
