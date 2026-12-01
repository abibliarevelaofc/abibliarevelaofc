require("dotenv").config();
const mongoose = require("mongoose");

async function testar() {
    try {
        if (!process.env.MONGODB_URI) {
            throw new Error("MONGODB_URI não encontrada no arquivo .env");
        }

        await mongoose.connect(process.env.MONGODB_URI, {
            serverSelectionTimeoutMS: 10000
        });

        console.log("MONGODB CONECTADO COM SUCESSO!");

        await mongoose.disconnect();
    } catch (erro) {
        console.log("FALHA NA CONEXAO:");
        console.log(erro.name);
        console.log(erro.message);
    }

    process.exit(0);
}

testar();
