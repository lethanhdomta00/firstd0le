package avatar.play.offline;

import avatar.constants.Cmd;
import avatar.db.DbManager;
import avatar.item.Item;
import avatar.message.MessageHandler;
import avatar.message.ParkMsgHandler;
import avatar.model.Boss;
import avatar.model.Npc;
import avatar.model.User;
import avatar.network.Message;
import avatar.network.Session;
import avatar.play.MapManager;
import avatar.play.Zone;
import avatar.server.Utils;
import lombok.Builder;
import org.json.simple.JSONArray;
import org.json.simple.JSONObject;
import org.json.simple.JSONValue;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.security.SecureRandom;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.*;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;

public class botPlayer extends User{
    private List<String> textChats;
    private static botPlayer instance;
    private static Map<Integer, List<int[]>> zoneCoordinates = new HashMap<>();//tọa độ boss di chuyển trong map
    private static int currentCoordinateIndex = 0;


    public botPlayer() {
        super();
        initializeCoordinates();
    }

    public static botPlayer getInstance() {
        if (instance == null) {
            instance = new botPlayer();
        }
        return instance;
    }
    // Khởi tạo danh sách tên và gender





    private void initializeCoordinates() {
        List<int[]> map11 = Arrays.asList(
                new int[]{120, 47},
                new int[]{34, 36},
                new int[]{146, 60},
                new int[]{107, 79},
                new int[]{164, 106},
                new int[]{58, 69},
                new int[]{78, 89},
                new int[]{162, 57},
                new int[]{226, 161},
                new int[]{274, 54},
                new int[]{470, 151},
                new int[]{500, 151},
                new int[]{524, 151},
                new int[]{189, 60},
                new int[]{62, 109},
                new int[]{150, 54}
        );
        zoneCoordinates.put(11, map11);

        List<int[]> map7 = Arrays.asList(
                new int[]{130, 48}
        );
        zoneCoordinates.put(7, map7);

        List<int[]> map1 = Arrays.asList(
                new int[]{165, 100}
        );
        zoneCoordinates.put(1, map1);

        List<int[]> map2 = Arrays.asList(
                new int[]{204, 85}
        );
        zoneCoordinates.put(2, map2);

        List<int[]> map3 = Arrays.asList(
                new int[]{288, 97}
        );
        zoneCoordinates.put(3, map3);

        List<int[]> map5 = Arrays.asList(
                new int[]{188, 89}
        );
        zoneCoordinates.put(5, map5);

        List<int[]> map8 = Arrays.asList(
                new int[]{264, 69}
        );
        zoneCoordinates.put(8, map8);

        List<int[]> map0 = Arrays.asList(
                new int[]{92, 50},
                new int[]{92, 81},
                new int[]{276, 157}
        );
        zoneCoordinates.put(0, map0);

        List<int[]> map9 = Arrays.asList(
                new int[]{258, 156},
                new int[]{494, 44},
                new int[]{534, 48},
                new int[]{543, 76},
                new int[]{450, 88}
        );
        zoneCoordinates.put(9, map9);

        List<int[]> map23 = Arrays.asList(
                new int[]{646, 24},
                new int[]{742, 48   },
                new int[]{702, 60},
                new int[]{746, 72},
                new int[]{654, 96},
                new int[]{750, 115},
                new int[]{830, 120}
        );
        zoneCoordinates.put(23, map23);

        List<int[]> map27 = Arrays.asList(
                new int[]{314, 80},
                new int[]{350, 104},
                new int[]{460, 60},
                new int[]{446, 88},
                new int[]{518, 40},
                new int[]{598, 28},
                new int[]{622, 48}
        );
        zoneCoordinates.put(27, map27);

    }
    private static final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(2);
    private static final int TOTAL_BOSSES = 400000000; // Tổng số Boss muốn tạo
    public static int currentBossId = 1_000_000; // ID riêng cho Bot, không trùng user thật
    private static int bossCount = 0;
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final List<String> BOT_CHATS = Arrays.asList(
            "hello mn", "khu này đông vui ghê", "ai đi câu cá ko",
            "vào nông trại thu hoạch đây", "ai giao lưu kết bạn ko",
            "chúc ae chơi game vui vẻ", "hôm nay trời đẹp quá", "có ai bán nông sản ko"
    );

    @Override
    protected void saveData() {
        // Bot không lưu dữ liệu xuống MySQL
    }

    @Override
    public void close() throws IOException {
        if (getZone() != null) {
            getZone().leave(this);
        }
    }


    public void addBotToZone(User boss,int Map ,Zone zone) throws IOException {
        if (bossCount >= TOTAL_BOSSES) {
            return; // Dừng nếu đã tạo đủ số lượng Boss
        }

        boss.getWearing().clear();
        boss.setId(currentBossId++);
        assignRandomItemToBoss(boss);
        boss.bossMapId = Map;
        bossCount++;
        sendAndHandleMessages(boss);
        int mapId = zone.getMap().getId();

        if(mapId ==11){
            moveBot(boss,(byte) 0);
        }else{
            int randomInt = (int) (Math.random() * 2); // Kết quả sẽ là 0 hoặc 1
            moveBot(boss,(byte) randomInt);
        }

        List<int[]> coordinates = zoneCoordinates.get(mapId);
        if (coordinates != null && !coordinates.isEmpty()) {
            // Lấy tọa độ theo chỉ mục hiện tại
            int[] coordinate = coordinates.get(currentCoordinateIndex);
            moveBossXY(boss, coordinate[0], coordinate[1]);

            // Cập nhật chỉ mục tiếp theo (quay lại 0 nếu đã tới cuối danh sách)
            currentCoordinateIndex = (currentCoordinateIndex + 1) % coordinates.size();

        } else {
            System.err.println("Không có tọa độ cho bản đồ ID " + mapId);
        }
    }

    private void MoveArea(User boss,byte khu) throws IOException {
        ByteArrayOutputStream joinPank = new ByteArrayOutputStream();
        try (DataOutputStream dos2 = new DataOutputStream(joinPank)) {
            dos2.writeByte(boss.bossMapId);
            System.err.println("bot join " + boss.bossMapId);
            dos2.writeByte(khu);
            dos2.writeShort(boss.getX());//x
            dos2.writeShort(boss.getY());//y
            dos2.flush();
            byte[] dataJoinPak = joinPank.toByteArray();
            ParkMsgHandler parkMsgHandler1 = new ParkMsgHandler(boss.session);
            parkMsgHandler1.onMessage(new Message(Cmd.AVATAR_JOIN_PARK, dataJoinPak));
        }
        System.out.println("add boss khu :" + boss.getZone().getId());

    }


    private void assignRandomItemToBoss(User boss) {
        Map.Entry<String, Byte> nameAndGender = CharacterInfo.getRandomAndRemove();
        boss.setUsername(nameAndGender.getKey());
        boss.setGender(nameAndGender.getValue());

        int[][] maleOutfits = {
                {89, 88, 0, 4, 14},
                {620, 6038, 6037, 0, 4, 121},
                {89, 88, 0, 4, 121},
                {6038, 6037, 0, 4, 14}
        };
        int[][] femaleOutfits = {
                {127, 126, 0, 4, 608, 128},
                {127, 126, 0, 4, 128},
                {127, 126, 0, 4, 608},
                {127, 126, 0, 4, 14}
        };
        int[][] pool = (boss.getGender() == 1) ? maleOutfits : femaleOutfits;
        int[] chosen = pool[RANDOM.nextInt(pool.length)];
        for (int itemId : chosen) {
            boss.addItemToWearing(new Item(itemId));
        }
    }


    private void sendAndHandleMessages(User boss) throws IOException {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (DataOutputStream dos = new DataOutputStream(baos)) {
            dos.writeByte(0);
            dos.writeInt(1024);
            dos.writeUTF("MicroEmulator");
            dos.writeInt(512);
            dos.writeInt(1080);
            dos.writeInt(1920);
            dos.writeBoolean(true);
            dos.writeByte(0);
            dos.writeUTF("v1.0");
            dos.writeUTF("1");
            dos.writeUTF("2");
            dos.writeUTF("3");
            dos.flush();
            byte[] data = baos.toByteArray();

            MessageHandler handler = new MessageHandler(boss.session);
            handler.onMessage(new Message(Cmd.SET_PROVIDER, data));

            byte[] data2 = new byte[]{9};
            boss.session.getHandler(new Message(Cmd.GET_HANDLER, data2));
            if(boss.getId()>2000010000)
            {
                return;
            }
            MoveArea(boss,(byte)(Math.random() * 2));
        }
    }
    private void moveBot(User boss,byte khu) throws IOException {
        ByteArrayOutputStream baos1 = new ByteArrayOutputStream();
        try (DataOutputStream dos1 = new DataOutputStream(baos1)) {
            dos1.writeShort(boss.getX());//x
            dos1.writeShort(boss.getY());//y
            dos1.writeByte(khu);
            dos1.flush();
            byte[] data1 = baos1.toByteArray();
            ParkMsgHandler parkMsgHandler1 = new ParkMsgHandler(boss.session);
            parkMsgHandler1.onMessage(new Message(Cmd.MOVE_PARK, data1));;
        }
    }
    private void moveBossXY(User boss,int x,int y) throws IOException {
        System.out.println("Di chuyển boss tới tọa độ: (" + x + ", " + y + ")");
        ByteArrayOutputStream baos1 = new ByteArrayOutputStream();
        try (DataOutputStream dos1 = new DataOutputStream(baos1)) {
            dos1.writeShort(x);//x
            dos1.writeShort(y);//y
            dos1.writeByte(Math.random() < 0.5 ? 0 : 2);
            dos1.flush();
            byte[] data1 = baos1.toByteArray();
            ParkMsgHandler parkMsgHandler1 = new ParkMsgHandler(boss.session);
            parkMsgHandler1.onMessage(new Message(Cmd.MOVE_PARK, data1));
        }
    }

    public static Session createSession(User boss) {
        try {
            Socket mockSocket = new Socket() {
                @Override
                public java.net.SocketAddress getRemoteSocketAddress() {
                    return new InetSocketAddress("127.0.0.1", 19128);
                }

                @Override
                public java.io.InputStream getInputStream() {
                    return new java.io.InputStream() {
                        private final Object lock = new Object();

                        @Override
                        public int read() {
                            try {
                                synchronized (lock) {
                                    lock.wait();
                                }
                            } catch (InterruptedException ignored) {
                            }
                            return -1;
                        }

                        @Override
                        public int read(byte[] b, int off, int len) {
                            return read();
                        }
                    };
                }

                @Override
                public java.io.OutputStream getOutputStream() {
                    return new ByteArrayOutputStream();
                }
            };
            Session session = new Session(mockSocket, boss.getId()) {
                @Override
                public void sendMessage(Message ms) {
                    // Bot ảo không gửi gói tin qua TCP socket
                }
            };
            session.ip = "127.0.0.1";
            session.user = boss;
            session.connected = true;
            session.login = true;
            return session;
        } catch (Exception e) {
            e.printStackTrace();
        }
        return null;
    }
    @Builder
    public void addChat(String chat) {
        textChats.add(chat);
    }

    public static void spawnDefault50Bots() {
        getInstance(); // ensure zoneCoordinates initialized
        int[][] distribution = {
                {11, 10}, // Công viên trung tâm
                {9, 8},   // Khu giải trí / câu cá
                {23, 6},  // Khu cao cấp / Sân bay
                {0, 6},   // Công viên
                {1, 5},   // Khu mua sắm
                {2, 3},
                {3, 3},
                {5, 3},
                {7, 2},
                {8, 2},
                {27, 2}
        };
        int spawned = 0;
        for (int[] entry : distribution) {
            int mapId = entry[0];
            int count = entry[1];
            spawnBotsForMap(mapId, count);
            spawned += count;
        }
        System.out.println("BotManager: Da khoi tao " + spawned + " bot tu dong di chuyen!");
    }

    public static void spawnBotsForMap(int mapId, int count) {
        avatar.play.Map m = MapManager.getInstance().find(mapId);
        if (m == null || m.getZones() == null || m.getZones().isEmpty()) {
            return;
        }
        List<Zone> zones = m.getZones();
        List<int[]> coordinates = zoneCoordinates.get(mapId);
        if (coordinates == null || coordinates.isEmpty()) {
            coordinates = Collections.singletonList(new int[]{150, 80});
        }

        for (int i = 0; i < count; i++) {
            botPlayer bot = new botPlayer();
            bot.setId(currentBossId++);
            bot.session = createSession(bot);
            if (bot.session == null) {
                continue;
            }
            bot.getWearing().clear();
            bot.assignRandomItemToBoss(bot);
            bot.bossMapId = mapId;

            int zoneIdx = Math.min(i % 2, zones.size() - 1);
            Zone targetZone = zones.get(zoneIdx);
            int[] startCoord = coordinates.get(i % coordinates.size());
            int startX = startCoord[0] + RANDOM.nextInt(21) - 10;
            int startY = startCoord[1] + RANDOM.nextInt(15) - 7;
            bot.setX((short) Math.max(20, startX));
            bot.setY((short) Math.max(20, startY));

            try {
                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                try (DataOutputStream dos = new DataOutputStream(baos)) {
                    dos.writeByte(0);
                    dos.writeInt(1024);
                    dos.writeUTF("BotEmulator");
                    dos.writeInt(512);
                    dos.writeInt(1080);
                    dos.writeInt(1920);
                    dos.writeBoolean(true);
                    dos.writeByte(0);
                    dos.writeUTF("v1.0");
                    dos.writeUTF("1");
                    dos.writeUTF("2");
                    dos.writeUTF("3");
                    dos.flush();
                }
                new MessageHandler(bot.session).onMessage(new Message(Cmd.SET_PROVIDER, baos.toByteArray()));
                bot.session.getHandler(new Message(Cmd.GET_HANDLER, new byte[]{9}));
                bot.MoveArea(bot, (byte) targetZone.getId());
                startBotAI(bot, coordinates);
            } catch (Exception e) {
                e.printStackTrace();
            }
        }
    }

    private static void startBotAI(botPlayer bot, List<int[]> coordinates) {
        long initialDelay = 2000L + RANDOM.nextInt(4000);
        long period = 4500L + RANDOM.nextInt(3500);
        scheduler.scheduleAtFixedRate(() -> {
            try {
                Zone z = bot.getZone();
                if (z == null) {
                    return;
                }
                int[] wp = coordinates.get(RANDOM.nextInt(coordinates.size()));
                int nextX = Math.max(20, wp[0] + RANDOM.nextInt(41) - 20);
                int nextY = Math.max(20, wp[1] + RANDOM.nextInt(25) - 12);
                byte dir = (byte) (nextX >= bot.getX() ? 0 : 2);
                bot.setX((short) nextX);
                bot.setY((short) nextY);
                bot.setDirect(dir);
                bot.getMapService().move(bot);

                if (RANDOM.nextInt(100) < 5 && z.getPlayers().size() > 1) {
                    String chatMsg = BOT_CHATS.get(RANDOM.nextInt(BOT_CHATS.size()));
                    bot.getMapService().chat(bot, chatMsg);
                }
            } catch (Exception ignored) {
            }
        }, initialDelay, period, java.util.concurrent.TimeUnit.MILLISECONDS);
    }

    public static void spawnBotesForMap(int mapId) {
        List<int[]> coordinates = zoneCoordinates.get(mapId);
        int numBots = (coordinates != null) ? coordinates.size() : 0;
        spawnBotsForMap(mapId, numBots);
    }

}
