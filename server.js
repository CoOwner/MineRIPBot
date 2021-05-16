const { token, prefix } = require("./config");
const { Client, Collection } = require("discord.js");
const Enmap = require("enmap");
const { VultrexDB } = require("vultrex.db");
const ms = require("ms");
const fs = require('fs');
const { GiveawaysManager } = require('discord-giveaways');
const { suggestionsChannel, welcomeChannel, welcome, suggestion, announce, giveaway, reactionRoles, mutes, ban, voiceChannels, server, clearRoles } = require("./config.json");
const db2 = require('quick.db');

const client = new Client({
  disableEveryone: true,
  disabledEvents: ["TYPING_START"]
})

const db = new VultrexDB({
  provider: "sqlite",
  table: "main",
  fileName: "main"
});

client.giveawaysManager = new GiveawaysManager(client, {
    storage: "../../giveaways.json",
    updateCountdownEvery: 5000,
    default: {
        botsCanWin: false,
        embedColor: "#FF0000",
        reaction: "🎉"
    }
});
const manager = new GiveawaysManager(client, {
    storage: './giveaways.json',
    updateCountdownEvery: 10000,
    hasGuildMembersIntent: false,
    default: {
        botsCanWin: false,
        exemptPermissions: ['MANAGE_MESSAGES', 'ADMINISTRATOR'],
        embedColor: '#FF0000',
        embedColorEnd: '#000000',
        reaction: '🎉'
    }
});
client.giveawaysManager = manager;
async function getUserFromMention(mention, guild) {
    if (!mention) return;

    if (mention.startsWith('<@') && mention.endsWith('>')) {
        mention = mention.slice(2, -1);

        if (mention.startsWith('!')) {
            mention = mention.slice(1);
        }

        return guild.members.cache.get(mention) || await guild.members.fetch(mention).catch(() => {
            // .
        });
    }
}
let then = db.connect().then(() => {
    client.prefix = prefix;
    client.aliases = new Collection();
    client.categories = fs.readdirSync("./commands/")
    client.commands = new Collection();
    client.limits = new Map();
    client.warns = new Collection();
    client.snipes = new Map();
    client.db = db;
    const commands = require("./structures/command");
    commands.run(client)

    const events = require("./structures/event");
    events.run(client)
    console.log("hello uwu this is a bot")



        client.on("guildMemberAdd", async member => {
            let channel = member.guild.channels.cache.find(ch => ch.name === welcomeChannel);
            if(!channel) return;

            let embed = new Discord.MessageEmbed()
                .setColor(welcome.color)
                .setTitle(welcome.title.replace(/<username>/g, member.user.username))
                .setDescription(welcome.message.replace(/<memberCount>/g, member.guild.memberCount).replace(/<username>/g, member.user.username)
                    .replace(/<user>/g, member.user.toString()))
                .setFooter(welcome.footer.replace(/<memberCount>/g, member.guild.memberCount))
                .setThumbnail(member.user.displayAvatarURL({ format: "png", dynamic: true }))
                .setTimestamp()
            channel.send(welcome.message.replace(/<memberCount>/g, member.guild.memberCount).replace(/<username>/g, member.user.username)
                .replace(/<user>/g, member.user.toString()));
        });
//new code starts here
client.on("message", async msg => {
    if (msg.author.bot || !msg.content.startsWith(prefix)) return;

    const args = msg.content.slice(prefix.length).trim().split(/ +/g);
    const command = args.shift().toLowerCase();
    const message = msg;
    if (command === "suggest") {
        let sug = args.slice(0).join(" ");
        if (!sug) {
            let embed = new Discord.MessageEmbed()
                .setColor(suggestion.fail.color)
                .setTitle(suggestion.fail.title)
                .setDescription(suggestion.fail.noArgs)
            return msg.channel.send(embed);
        }
        let channel = msg.guild.channels.cache.find(ch => ch.name === suggestionsChannel);
        if (!channel) {
            let embed = new Discord.MessageEmbed()
                .setColor(suggestion.fail.color)
                .setTitle(suggestion.fail.title)
                .setDescription(suggestion.fail.noChannel)
            return msg.channel.send(embed);
        }

        let embed = new Discord.MessageEmbed()
            .setColor(suggestion.success.color)
            .setTitle(suggestion.success.title)
            .setDescription(`\`\`\`${sug}\`\`\``)
            .setFooter(suggestion.success.footer.replace(/<userTag>/g, msg.author.tag), msg.author.displayAvatarURL({
                format: "png",
                dynamic: true
            }))
            .setThumbnail(msg.author.displayAvatarURL({format: "png", dynamic: true}))
            .setTimestamp();

        let m = await channel.send(embed);
        await m.react("✅");
        m.react("❌");
        msg.channel.send(suggestion.success.message);


    }
    if(command === "gcreate") {
        let allowedRoles = giveaway.allowedRoles;
        if(!msg.member.roles.cache.some(r => allowedRoles.includes(r.name))) return;

        msg.channel.send(generateEmbed(giveaway.color, "What channel do you want the giveaway in?"));
        let answer = await awaitMessage(msg.channel, m => m.author.id === msg.author.id);

        if(answer.embeds) return;
        let channel = msg.guild.channels.cache.find(ch => ch.name === answer.replace(/#/, ""));
        if(!channel) return msg.channel.send(generateEmbed(giveaway.fail.color, "Couldn't find the channel"));
        if(!channel.isText()) return msg.channel.send(generateEmbed(giveaway.fail.color, "Must be a text channel"));

        let info = {
            channel: channel,
            time: null,
            winners: null,
            prize: null
        }

        msg.channel.send(generateEmbed(giveaway.color, "How long should the giveaway last?"));
        answer = await awaitMessage(msg.channel, m => m.author.id === msg.author.id);
        if(answer.embeds) return;

        if(!ms(answer)) return msg.channel.send(generateEmbed(giveaway.fail.color, "Invalid time format, (1h, 3h, 1d, 3d..)"));
        info.time = ms(answer);

        msg.channel.send(generateEmbed(giveaway.color, "how many winners should there be?"));
        answer = await awaitMessage(msg.channel, m => m.author.id === msg.author.id);
        if(answer.embeds) return;

        if(!parseInt(answer)) return msg.channel.send(generateEmbed(giveaway.fail.color, "That doesn't look like a valid number."));
        if(parseInt(answer) > giveaway.maxWinners) return msg.channel.send(generateEmbed(giveaway.fail.color, "Max possible winners is " + giveaway.maxWinners));

        info.winners = parseInt(answer);

        msg.channel.send(generateEmbed(giveaway.color, "What do you want to give away?"));
        answer = await awaitMessage(msg.channel, m => m.author.id === msg.author.id);
        if(answer.embeds) return;

        if(!answer.length > 128) return msg.channel.send(generateEmbed(giveaway.fail.color, "Only 128 chars allowed."));
        info.prize = answer;

        manager.start(info.channel, {
            time: info.time,
            prize: info.prize,
            winnerCount: info.winners
        });

        return msg.channel.send(generateEmbed(giveaway.success.color, "Giveaway has been created in " + channel.name));

    }

    if(command === "gstart") {
        let allowedRoles = giveaway.allowedRoles;
        if(!msg.member.roles.cache.some(r => allowedRoles.includes(r.name))) return;

        let time = args[0];
        if(!time || !ms(time)) return msg.channel.send(generateEmbed(giveaway.fail.color, giveaway.fail.title, giveaway.fail.start.noArgs));

        let winners = args[1].replace(/w/g, "");
        if(!parseInt(winners)) return msg.channel.send(generateEmbed(giveaway.fail.color, giveaway.fail.title, giveaway.fail.start.noArgs));
        if(parseInt(winners) < 0 || parseInt(winners) > 20) return msg.channel.send(generateEmbed(giveaway.fail.color, giveaway.fail.title, giveaway.fail.invalidWinners));

        let prize = args.slice(2).join(" ");
        if(!prize) return msg.channel.send(generateEmbed(giveaway.fail.color, giveaway.fail.title, giveaway.fail.start.noArgs));
        manager.start(msg.channel, {
            time: ms(time),
            prize: prize,
            // The giveaway winner count
            winnerCount: parseInt(winners),
        });
    }

    if(command === "greroll") {
        let allowedRoles = giveaway.allowedRoles;
        if(!msg.member.roles.cache.some(r => allowedRoles.includes(r.name))) return;

        let messageID = args[0];
        if(!messageID || !parseInt(messageID)) return msg.channel.send(generateEmbed(giveaway.fail.color, giveaway.fail.title, giveaway.fail.reroll.noArgs));
        manager.reroll(messageID)
            .then(() => {
                return msg.channel.send(generateEmbed(giveaway.success.color, giveaway.success.title, giveaway.success.reroll));
            })
            .catch(e => {
                return msg.channel.send(generateEmbed(giveaway.fail.color, giveaway.fail.title, `No giveaway found for ${messageID}.`));
            })
    }

    if(command === "gend") {
        let allowedRoles = giveaway.allowedRoles;
        if(!msg.member.roles.cache.some(r => allowedRoles.includes(r.name))) return;

        let messageID = args[0];
        if(!messageID || !parseInt(messageID)) return msg.channel.send(generateEmbed(giveaway.fail.color, giveaway.fail.title, giveaway.fail.reroll.noArgs));
        manager.end(messageID)
            .then(() => {
                return msg.channel.send(generateEmbed(giveaway.success.color, giveaway.success.title, giveaway.success.end));
            })
            .catch(e => {
                console.log(e);
                return msg.channel.send(generateEmbed(giveaway.fail.color, giveaway.fail.title, `No giveaway found for ${messageID}.`));
            })
    }

});
}
)
//thingy
    let generateEmbed = (color, title, message) => {
        let e = new Discord.MessageEmbed()
            .setColor(color)
            .setTitle(title);
        if(message) e.setDescription(message);
        return e;
    }

    let awaitMessage = async (channel, filter) => {
        let m;

        try {
            m = await channel.awaitMessages(filter, { max: 1, time: 60000, errors: ['time'] });
        } catch(e) {
            let embed = new Discord.MessageEmbed()
                .setColor(giveaway.fail.color)
                .setTitle(giveaway.fail.title)
                .setDescription(giveaway.fail.noTime)
                .setTimestamp();

            return channel.send(embed);
        }

        m.first().delete();

        return m.first().content;

    };

    client.on("guildMemberAdd", async member => {
        let channel = member.guild.channels.cache.find(ch => ch.name === welcomeChannel);
        if(!channel) return;

        let embed = new Discord.MessageEmbed()
            .setColor(welcome.color)
            .setTitle(welcome.title.replace(/<username>/g, member.user.username))
            .setDescription(welcome.message.replace(/<memberCount>/g, member.guild.memberCount).replace(/<username>/g, member.user.username)
                .replace(/<user>/g, member.user.toString()))
            .setFooter(welcome.footer.replace(/<memberCount>/g, member.guild.memberCount))
            .setThumbnail(member.user.displayAvatarURL({ format: "png", dynamic: true }))
            .setTimestamp()
        channel.send(welcome.message.replace(/<memberCount>/g, member.guild.memberCount).replace(/<username>/g, member.user.username)
            .replace(/<user>/g, member.user.toString()));
    });

    client.on("messageReactionAdd", async (reaction, user) => {
        let data = db.get(reaction.message.guild.id);
        if(!data || reaction.message.id !== data.messageId) return;
        if(reaction.message.partial) await reaction.message.fetch();

        let msg = reaction.message;
        let emoji = reaction.emoji.id || reaction.emoji.name;
        let member = await msg.guild.members.fetch(user.id);

        let roles = reactionRoles.roles;
        let select = roles.filter(r => r.emoji == emoji);
        if(select) select = select[0];

        if(select) {
            member.roles.add(select.role);
        }

    });

    client.on("messageReactionRemove", async (reaction, user) => {
        let data = db.get(reaction.message.guild.id);
        if(!data || reaction.message.id !== data.messageId) return;
        if(reaction.message.partial) await reaction.message.fetch();

        let msg = reaction.message;
        let emoji = reaction.emoji.id || reaction.emoji.name;
        let member = await msg.guild.members.fetch(user.id);

        let roles = reactionRoles.roles;
        let select = roles.filter(r => r.emoji == emoji);
        if(select) select = select[0];

        if(select) {
            member.roles.remove(select.role);
        }
    });
//logging shit
client.giveawaysManager.on("giveawayReactionAdded", (giveaway, member, reaction) => {
    console.log(`${member.user.tag} entered giveaway #${giveaway.messageID} (${reaction.emoji.name})`);
});

client.giveawaysManager.on("giveawayReactionRemoved", (giveaway, member, reaction) => {
    console.log(`${member.user.tag} unreact to giveaway #${giveaway.messageID} (${reaction.emoji.name})`);
});

client.giveawaysManager.on("giveawayEnded", (giveaway, winners) => {
    console.log(`Giveaway #${giveaway.messageID} ended! Winners: ${winners.map((member) => member.user.username).join(', ')}`);
});
//
client.on("message", async () => {

    setInterval(() => {
        const results = db2.fetchAll().filter(({ ID }) => {
            return ID.startsWith('MUTE_')
        });


        results.forEach(async obj => {
            const { ID } = obj;
            const data = JSON.parse(obj.data);
            const time = data.time - (Date.now() - data.date);

            if(time < 0) {
                const guild = client.guilds.cache.get(data.guild);

                const member = guild ? guild.members.cache.get(data.id) || await guild.members.fetch(data.id).catch(() => {}) : null;

                if(!guild || !member) {
                    db2.delete(ID);
                    return;
                }

                const mute = guild.roles.cache.find(role => role.name.toLowerCase() === 'muted');

                if(mute) {
                    member.roles.remove(mute).catch(() => {

                    })
                }
                db2.delete(ID);

            }
        })
    }, 60000)


});





import('discord.js').TextChannel

async function clear(channel, num, total = 0) {
    if (num <= 0) return total;
    const messages = await channel.messages.fetch({
        limit: num > 100 ? 100 : num
    });

    if (!messages.size) return total;

    await channel.bulkDelete(messages, true);

    total += messages.size;

    num -= messages.size;

    return clear(channel, num, total);
}
    //
const Discord = require('discord.js')
module.exports.run = async (client, message) => {
      const channel = client.channels.cache.get('839327138691416126');
client.on("guildBanAdd", function(guild, user) {
  const log = new Discord.MessageEmbed()
  .setTitle("ACTION TRIGGERED | MEMBER BANNED")
  .setColor("YELLOW")
      .setDescription(`*User has been banned in \`${guild.name}\`* \n\n`
  + `• User Kicked : <@${user}> \n`)
  .setTimestamp()
  .setFooter("MineRIP Logs / This was recorded by the audit-log checker.")
  channel.send(log);
});  
}
client.login(token)
