const { Client, MessageEmbed } = require("discord.js");
const client = new Client();
const Enmap = require("enmap");
const fs = require("fs");

const { token, prefix, messages, categories, staffRoles, ticketChannelId, logChannelId } = require("./tickets.json");
const db = new Enmap({ name: "database" });

client.on("ready", async () => {
    console.log(`${client.user.tag} is ready to serve master!`);
});

client.on("message", async msg => {
    if(msg.author.bot || !msg.guild) return;

    let channel = msg.guild.channels.cache.get(ticketChannelId);
    if(!channel) return console.error("Couldn't find the ticketChannelId.");

    if(msg.channel.id === channel.id && !msg.content.startsWith(prefix)) {
        db.ensure(msg.author.id, {
            active: [],
            finished: []
        });

        let userDb = db.get(msg.author.id);
        if(userDb.active.length > 0) {
            msg.delete();
            return msg.channel.send(
                new MessageEmbed()
                    .setColor("RED")
                    .setAuthor(`${msg.author.tag}`, msg.author.displayAvatarURL({ dynamic: true, format: "png" }))
                    .setDescription(`Please use your current ticket instead, <#${userDb.active[0].channelID}>`)
                    .setTimestamp()
                    .setFooter(messages.createMessage.footer)
            ).then(m => m.delete({ timeout: 7500 }));
        }

        let perms = [{ id: msg.guild.id, deny: ["VIEW_CHANNEL"]}, { id: msg.author.id, allow: ["VIEW_CHANNEL", "READ_MESSAGE_HISTORY", "SEND_MESSAGES", "ATTACH_FILES", "ADD_REACTIONS", "USE_EXTERNAL_EMOJIS", "EMBED_LINKS"]}];
        for(let i = 0; i < staffRoles.length; i++) {
            perms.push({ id: staffRoles[i], allow: ["VIEW_CHANNEL", "READ_MESSAGE_HISTORY", "SEND_MESSAGES", "ATTACH_FILES", "ADD_REACTIONS", "USE_EXTERNAL_EMOJIS", "EMBED_LINKS"]});
        }

        let ticketChannel = await msg.guild.channels.create(`ticket-${msg.author.username}`, {
            type: "text",
            topic: new Date(),
            parent: categories.pendingId,
            permissionOverwrites: perms,
            reason: `Ticket for ${msg.author.tag}`
        });

        ticketChannel.send(
            new MessageEmbed()
                .setColor(messages.welcomeMessage.color)
                .setAuthor(messages.welcomeMessage.title.replace(/<user>/g, msg.author.username))
                .setDescription(messages.welcomeMessage.message.replace(/<question>/g, msg.content).replace(/<user>/g, msg.author))
                .setFooter(messages.welcomeMessage.footer)
                .setTimestamp()
        )

        ticketChannel.send(`<@${msg.author.id}>`).then(m => m.delete({ timeout: 200 }));

        msg.channel.send(
            new MessageEmbed()
                .setColor("RED")
                .setAuthor(`${msg.author.tag}`, msg.author.displayAvatarURL({ dynamic: true, format: "png" }))
                .setDescription(messages.ticketCreated.message.replace(/<ticket>/g, ticketChannel))
                .setTimestamp()
                .setFooter(messages.ticketCreated.footer)
        ).then(m => m.delete({ timeout: 5000 }));
        msg.delete();

        db.push(msg.author.id, {
            channelID: ticketChannel.id,
            userID: msg.author.id,
            when: Date.now()
        }, "active");

        let logChannel = msg.guild.channels.cache.get(logChannelId);
        if(logChannel) {
            logChannel.send(
                new MessageEmbed()
                    .setColor("GREEN")
                    .setTitle(`Ticket Created | ${msg.author.tag}`)
                    .addField("Ticket", ticketChannel)
                    .addField("Question", msg.content)
            )
        }
    }

    let check = getData(msg.channel.id);

    if(check) {
        let data = check;

        if(msg.author.id === data.userID && msg.channel.parentID != categories.pendingId) {
            msg.channel.edit({ parentID: categories.pendingId });
        }
        if(msg.author.id != data.userID && msg.channel.parentID != categories.respondedId) {
            msg.channel.edit({ parentID: categories.respondedId });
        }
    }

    if(!msg.content.startsWith(prefix)) return;

    const args = msg.content.slice(prefix.length).trim().split(/ +/g);
    const command = args.shift().toLowerCase();

    if(command === "createmessage") {
        let cm = messages.createMessage;
        let embed = new MessageEmbed()
            .setColor(cm.color)
            .setTitle(cm.title)
            .setDescription(cm.message)
            .setFooter(cm.footer)

        msg.channel.send(embed);
        msg.delete();
    }

    if(command === "close") {
        let cm = messages.closeMessage;

        let data = getData(msg.channel.id);
        if(!data) {
            return msg.channel.send(generateEmbed("RED", "❌ Error", "This is not a ticket channel."));
        }

        if(!msg.member.roles.cache.some(r => staffRoles.includes(r.id))) {
            return;
        }

        let m = await msg.channel.send(
            new MessageEmbed()
                .setColor(cm.color)
                .setTitle(cm.title)
                .setDescription(cm.message)
                .setFooter(cm.footer)
                .setTimestamp()
        );

        m.react("✅");
        m.react("❌");

        let filter = (_, user) => user.id === msg.author.id;
        await m.awaitReactions(filter, { max: 1, time: 60000 })
            .then(async collected => {
                if(collected.first().emoji.name === "✅") {

                    let perms = [{ id: msg.guild.id, deny: ["VIEW_CHANNEL"]}];
                    for(let perm of staffRoles) {
                        perms.push({id: perm, allow: ["VIEW_CHANNEL", "READ_MESSAGE_HISTORY", "SEND_MESSAGES", "ATTACH_FILES", "ADD_REACTIONS", "USE_EXTERNAL_EMOJIS", "EMBED_LINKS"]})
                    }

                    db.push(data.userID, data, "finished");
                    db.remove(data.userID, e => e.channelID === msg.channel.id, "active");

                    // m.delete();
                    // msg.delete();

                    msg.channel.send(generateEmbed("RED", "✅ Success", `Ticket closed by ${msg.author}\n\nDeleting after 5 seconds...`));

                    let transcript = await getTranscript(msg.channel);
                    await saveTranscript(transcript, 1);

                    let logChannel = msg.guild.channels.cache.get(logChannelId);
                    if(logChannel) {
                        logChannel.send(
                            new MessageEmbed()
                                .setColor("GREEN")
                                .setTitle(`Ticket Closed`)
                                .addField("Ticket", msg.channel)
                                .addField("Mod", msg.author)
                                .addField("User", `<@${data.userID}>`)
                                .setTimestamp()
                                .attachFiles([
                                    {
                                        attachment: `./tickets/1.txt`,
                                        name: "log.txt"
                                    }
                                ])
                        )
                    }

                    let embed = new MessageEmbed()
                        .setColor(messages.closeMessage.dm.color)
                        .setTitle(messages.closeMessage.dm.title)
                        .setDescription(messages.closeMessage.dm.message)
                        .attachFiles([
                            {
                                attachment: `./tickets/1.txt`,
                                name: "log.txt"
                            }
                        ]);

                    let user = await msg.guild.members.fetch(data.userID);
                    user.send(embed).catch(() => null);

                    setTimeout(() => {
                        msg.channel.delete();
                    }, 5000);

                } else {
                    m.delete();
                    msg.delete();
                }
            })
            .catch(e => {
                console.log(e);
                m.delete();
                msg.delete();
            });
    }

});

let generateEmbed = (color, title, message) => {
    let e = new MessageEmbed()
        .setColor(color)
        .setTitle(title);
    if(message) e.setDescription(message);
    return e;
}

let getData = (id) => {
    let all = db.array().filter(e => e.active && e.active.length);

    let check = false;
    for(let i = 0; i < all.length; i++) {
        if(all[i].active.filter(e => e.channelID === id).length > 0) {
            check = all[i].active.filter(e => e.channelID === id)[0];
        }
    }

    return check;
}

let getTranscript = async (channel, limit = 10000) => {
    let messages = [];
    let id;

    while (true) {
        const options = { limit: 100 };
        if (id) options.before = id;

        const msgs = await channel.messages.fetch(options);
        messages.push(...msgs.array());
        id = msgs.last().id;

        if (msgs.size != 100 || messages >= limit) {
            break;
        }
    }

    messages = messages.filter(message => !message.embeds[0]).filter(a => !a.author.bot);
    return messages.map(message => {
        let date = new Date(message.createdTimestamp);
        let d = `${date.getDate()}/${date.getMonth()+1}/${date.getFullYear()} ${date.getHours()}:${date.getMinutes()}:${date.getSeconds()}`;

        return `${d} ${message.author.tag}: ${message.content}`;
    }).reverse();
}

let saveTranscript = async (data, id) => {
    let file = fs.writeFileSync(`./tickets/${id}.txt`, data.join("\n"), "utf8");
    return file;
}

client.login(token);