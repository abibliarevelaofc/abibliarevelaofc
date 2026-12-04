
const mongoose = require("mongoose");

const EnqueteSchema = new mongoose.Schema(
    {
        data: {
            type: String,
            required: true,
            unique: true
        },

        pergunta: {
            type: String,
            required: true,
            trim: true
        },

        opcoes: {
            type: [
                {
                    texto: {
                        type: String,
                        required: true,
                        trim: true
                    }
                }
            ],
            validate: {
                validator: opcoes => opcoes.length >= 2 && opcoes.length <= 4,
                message: "A enquete precisa ter entre 2 e 4 opções."
            }
        },

        respostaCorreta: {
            type: Number,
            required: true,
            min: 0,
            max: 3
        },

        explicacao: {
            type: String,
            required: true,
            trim: true
        },

        referencia: {
            type: String,
            required: true,
            trim: true
        },

        votos: [
            {
                usuarioId: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "User",
                    required: true
                },

                opcao: {
                    type: Number,
                    required: true
                },

                votadoEm: {
                    type: Date,
                    default: Date.now
                }
            }
        ]
    },
    {
        timestamps: true
    }
);

EnqueteSchema.index(
    { data: 1 },
    { unique: true }
);

module.exports = mongoose.model("Enquete", EnqueteSchema);
