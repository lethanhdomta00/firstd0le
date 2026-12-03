package avatar.service;

import avatar.Farm.*;
import avatar.db.DbManager;
import avatar.item.PartManager;
import avatar.lib.KeyValue;
import avatar.model.GameData;
import avatar.model.ImageInfo;
import avatar.constants.Cmd;
import avatar.model.User;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Vector;
import avatar.server.Avatar;
import java.io.IOException;
import java.io.DataOutputStream;
import avatar.network.Message;
import avatar.network.Session;
import java.io.ByteArrayInputStream;
import java.io.DataInputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.List;
import org.apache.log4j.Logger;
import org.json.simple.JSONArray;
import org.json.simple.JSONObject;
import org.json.simple.JSONValue;

import java.sql.*;

public class FarmService extends Service {

    private static final Logger logger = Logger.getLogger(Service.class);
    private static final Map<Short, short[]> COOK_RECIPES = loadCookRecipes();

    private static Map<Short, short[]> loadCookRecipes() {
        Map<Short, short[]> map = new HashMap<>();
        // Default fallback from farm_info.dat
        map.put((short) 25, new short[]{263, 1440});
        map.put((short) 26, new short[]{272, 120});
        map.put((short) 27, new short[]{273, 240});
        map.put((short) 28, new short[]{274, 60});
        map.put((short) 29, new short[]{275, 60});
        byte[] dat = Avatar.getFile("res/data/farm_info.dat");
        if (dat == null) {
            return map;
        }
        for (int pos = 0; pos < dat.length - 10; pos++) {
            int count = ((dat[pos] & 0xFF) << 8) | (dat[pos + 1] & 0xFF);
            if (count >= 3 && count <= 50) {
                try (DataInputStream dis = new DataInputStream(new ByteArrayInputStream(dat, pos + 2, dat.length - pos - 2))) {
                    Map<Short, short[]> parsed = new HashMap<>();
                    boolean ok = true;
                    for (int i = 0; i < count; i++) {
                        short id = dis.readShort();
                        String name = dis.readUTF();
                        short prod = dis.readShort();
                        short mins = dis.readShort();
                        short nIng = dis.readShort();
                        if (id < 0 || id > 500 || nIng < 1 || nIng > 10 || mins < 1 || mins > 2000 || name.length() < 2) {
                            ok = false;
                            break;
                        }
                        for (int j = 0; j < nIng; j++) {
                            dis.readShort();
                            dis.readShort();
                        }
                        parsed.put(id, new short[]{prod, mins});
                    }
                    if (ok && !parsed.isEmpty()) {
                        return parsed;
                    }
                } catch (Exception ignored) {
                }
            }
        }
        return map;
    }

    private void saveFarmState() {
        try {
            this.session.user.saveCurrencyToDb();
            this.session.user.saveFarmData(this.session.user.getId());
        } catch (SQLException e) {
            e.printStackTrace();
        }
    }

    public FarmService(Session cl) {
        super(cl);
    }


    public void sellFarmitm(User user, Message ms) throws IOException {
        short idFarmItm = ms.reader().readShort();
        int earned = 0;

        // 1. Kiểm tra trong danh sách nông sản đã thu hoạch của user
        NongSan foundNs = null;
        for (NongSan ns : user.NongSan) {
            if (ns.getId() == idFarmItm && ns.getSoluong() > 0) {
                foundNs = ns;
                break;
            }
        }
        if (foundNs != null) {
            farmItem itemf = PartManager.getInstance().findFarmitemByID(idFarmItm);
            int unitPrice = (itemf != null && itemf.getSell() > 0) ? itemf.getSell() : 10;
            earned = foundNs.getSoluong() * unitPrice;
            user.NongSan.remove(foundNs);
        } else {
            // 2. Kiểm tra trong Nông sản đặc biệt (thịt cá, khế, tinh dầu, món ăn đã nấu...)
            NongSanDacBiet foundNsdb = null;
            for (NongSanDacBiet nsdb : user.NongSanDacBiet) {
                if (nsdb.getId() == idFarmItm && nsdb.getSoluong() > 0) {
                    foundNsdb = nsdb;
                    break;
                }
            }
            if (foundNsdb != null) {
                farmItem itemf = PartManager.getInstance().findFarmitemByID(idFarmItm);
                int unitPrice = (itemf != null && itemf.getSell() > 0) ? itemf.getSell() : 10;
                earned = foundNsdb.getSoluong() * unitPrice;
                user.NongSanDacBiet.remove(foundNsdb);
            }
        }

        if (earned > 0) {
            user.updateXu(earned);
        }
        saveFarmState();

        Message res = new Message(Cmd.GET_CARD);
        DataOutputStream ds = res.writer();
        ds.writeInt(earned);
        ds.writeInt((int) user.getXu());
        ds.writeShort(idFarmItm);
        ds.flush();
        this.session.sendMessage(res);
        user.getAvatarService().updateMoney(0);
    }

    public void harvestStarFruit(Message ms) throws IOException {
        short starFruitId = 215; // Quả Khế
        short qty = 10;
        NongSanDacBiet existing = null;
        for (NongSanDacBiet ns : this.session.user.NongSanDacBiet) {
            if (ns.getId() == starFruitId) {
                existing = ns;
                break;
            }
        }
        if (existing != null) {
            existing.setSoluong(existing.getSoluong() + qty);
        } else {
            this.session.user.NongSanDacBiet.add(new NongSanDacBiet(starFruitId, qty));
        }
        saveFarmState();

        Message res = new Message(Cmd.HARVEST_STARFRUIT);
        DataOutputStream ds = res.writer();
        ds.writeShort(starFruitId);
        ds.writeShort(qty);
        ds.flush();
        this.session.sendMessage(res);
    }

    public void updateStarFruit(Message ms) throws IOException {
        byte step = ms.reader().available() > 0 ? ms.reader().readByte() : 0;
        int nextLv = this.session.user.starfruitLevel + 1;
        int costXu = nextLv * 10000;
        short minutes = 1;

        if (step == 0) {
            Message res = new Message(Cmd.UPDATE_STARFRUIL);
            DataOutputStream ds = res.writer();
            ds.writeByte(0);
            ds.writeUTF("Bạn có muốn nâng cấp cây khế lên Lv" + nextLv + " với giá " + costXu + " xu (thời gian " + minutes + " phút) không ?");
            ds.flush();
            this.session.sendMessage(res);
            return;
        }

        if (this.session.user.getXu() < costXu) {
            this.session.user.getAvatarService().serverDialog("Bạn không đủ " + costXu + " xu để nâng cấp cây khế!");
            return;
        }
        this.session.user.updateXu(-costXu);
        this.session.user.starfruitEndTime = System.currentTimeMillis() + minutes * 60_000L;
        saveFarmState();

        Message res = new Message(Cmd.UPDATE_STARFRUIL);
        DataOutputStream ds = res.writer();
        ds.writeByte(1);
        ds.writeInt(costXu);
        ds.writeShort(minutes);
        ds.flush();
        this.session.sendMessage(res);
    }

    public void updateStarFruitByMoney(Message ms) throws IOException {
        byte step = ms.reader().available() > 0 ? ms.reader().readByte() : 0;
        int nextLv = this.session.user.starfruitLevel + 1;
        int costLuong = 5;

        if (step == 0) {
            Message res = new Message(Cmd.UPDATE_STARTFRUIT_BYMONEY);
            DataOutputStream ds = res.writer();
            ds.writeByte(0);
            ds.writeUTF("Bạn có muốn hoàn thành nhanh nâng cấp cây khế lên Lv" + nextLv + " với giá " + costLuong + " lượng không ?");
            ds.flush();
            this.session.sendMessage(res);
            return;
        }

        if (this.session.user.getLuong() < costLuong) {
            this.session.user.getAvatarService().serverDialog("Bạn không đủ " + costLuong + " lượng để hoàn thành!");
            return;
        }
        this.session.user.updateLuong(-costLuong);
        this.session.user.starfruitLevel = nextLv;
        this.session.user.starfruitEndTime = 0L;
        saveFarmState();

        Message res = new Message(Cmd.UPDATE_STARTFRUIT_BYMONEY);
        DataOutputStream ds = res.writer();
        ds.writeByte(1);
        ds.writeInt(0);
        ds.writeShort(43);
        ds.writeInt((int) this.session.user.getXu());
        ds.writeInt(this.session.user.getLuong());
        ds.flush();
        this.session.sendMessage(res);
    }

    public void finishStarFruit(Message ms) throws IOException {
        this.session.user.starfruitLevel++;
        this.session.user.starfruitEndTime = 0L;
        saveFarmState();

        Message res = new Message(Cmd.FINISH_STARFRUIT);
        DataOutputStream ds = res.writer();
        ds.writeBoolean(true);
        ds.writeShort(43);
        ds.flush();
        this.session.sendMessage(res);
    }

    public void cooking(Message ms) throws IOException {
        short cookId = ms.reader().available() >= 2 ? ms.reader().readShort() : -1;
        if (cookId == -1) {
            this.session.user.cookingId = 0;
            this.session.user.cookingEndTime = 0L;
            saveFarmState();
            Message res = new Message(Cmd.COOKING);
            DataOutputStream ds = res.writer();
            ds.writeShort(-1);
            ds.flush();
            this.session.sendMessage(res);
            return;
        }

        short[] recipe = COOK_RECIPES.get(cookId);
        short minutes = (recipe != null && recipe[1] > 0) ? recipe[1] : 60;
        this.session.user.cookingId = cookId;
        this.session.user.cookingEndTime = System.currentTimeMillis() + minutes * 60_000L;
        saveFarmState();

        Message res = new Message(Cmd.COOKING);
        DataOutputStream ds = res.writer();
        ds.writeShort(cookId);
        ds.writeShort(minutes);
        ds.flush();
        this.session.sendMessage(res);
    }

    public void nauNhanh(Message ms) throws IOException {
        byte step = ms.reader().available() > 0 ? ms.reader().readByte() : 0;
        int costLuong = 5;

        if (step == 0) {
            Message res = new Message(Cmd.NAU_NHANH);
            DataOutputStream ds = res.writer();
            ds.writeByte(0);
            ds.writeUTF("Bạn có muốn nấu nhanh với giá " + costLuong + " lượng không ?");
            ds.flush();
            this.session.sendMessage(res);
            return;
        }

        if (this.session.user.getLuong() < costLuong) {
            this.session.user.getAvatarService().serverDialog("Bạn không đủ " + costLuong + " lượng để nấu nhanh!");
            return;
        }
        this.session.user.updateLuong(-costLuong);
        this.session.user.cookingEndTime = System.currentTimeMillis();
        saveFarmState();

        Message res = new Message(Cmd.NAU_NHANH);
        DataOutputStream ds = res.writer();
        ds.writeByte(1);
        ds.writeInt(costLuong);
        ds.writeInt(this.session.user.getLuong());
        ds.writeInt(this.session.user.getLuongKhoa());
        ds.flush();
        this.session.sendMessage(res);
    }

    public void harvestCook(Message ms) throws IOException {
        short cookId = (short) (this.session.user.cookingId > 0 ? this.session.user.cookingId : 28);
        short[] recipe = COOK_RECIPES.get(cookId);
        int productId = recipe != null ? recipe[0] : cookId;

        NongSanDacBiet existing = null;
        for (NongSanDacBiet item : this.session.user.NongSanDacBiet) {
            if (item.getId() == productId) {
                existing = item;
                break;
            }
        }
        if (existing != null) {
            existing.setSoluong(existing.getSoluong() + 1);
        } else {
            this.session.user.NongSanDacBiet.add(new NongSanDacBiet(productId, 1));
        }

        this.session.user.cookingId = 0;
        this.session.user.cookingEndTime = 0L;
        saveFarmState();

        Message res = new Message(Cmd.HARVEST_COOK);
        DataOutputStream ds = res.writer();
        ds.writeShort(cookId);
        ds.flush();
        this.session.sendMessage(res);
    }


    //trồng cây
// Phương thức trồng cây
    public void plandSeed(Message ms) throws IOException, SQLException {
        int idUser = ms.reader().readInt();
        int indexCell = ms.reader().readByte();
        int idSeed = ms.reader().readByte();

        HatGiong hd = this.session.user.findhatgiong(idSeed);
        // Kiểm tra ô đất có tồn tại trong danh sách không
        if (indexCell >= 0 && indexCell < this.session.user.landItems.size() && hd.getSoluong()>0 ) {
            // Lấy ô đất tại vị trí indexCell và cập nhật thông tin
            LandItem landItem = this.session.user.landItems.get(indexCell);
            landItem.setType(idSeed); // Đặt mã cây mới
            hd.setSoluong(hd.getSoluong()-1);
            landItem.setSucKhoe(100);
            landItem.setGrowthTime(0); // Reset thời gian tăng trưởng, vì cây mới vừa trồng
            landItem.setResourceCount(0); // Đặt số lượng tài nguyên về 0, vì cây mới chưa có tài nguyên
            landItem.setWatered(false); // Đặt trạng thái tưới nước ban đầu
            landItem.setFertilized(false); // Đặt trạng thái bón phân ban đầu
            landItem.setHarvestable(false); // Đặt trạng thái chưa thể thu hoạch
        } else {
            // Nếu ô đất không tồn tại, có thể xử lý ngoại lệ hoặc thông báo lỗi
            System.out.println("Ô đất không tồn tại hoặc indexCell không hợp lệ.");
        }

        // Tạo Message và gửi thông tin trồng cây
        saveFarmState();
        ms = new Message(Cmd.PLANT_SEED);
        DataOutputStream ds = ms.writer();
        ds.writeInt(idUser);
        ds.writeByte(indexCell);
        ds.writeByte(idSeed);
        ds.flush();
        this.session.sendMessage(ms);
    }


    //thu hoạch
    public void treeHarvest(Message ms) throws IOException {
        int idfarm = ms.reader().readInt();//idUser
        byte indexcell = ms.reader().readByte();
        ms = new Message(Cmd.TREE_HARVEST);
        DataOutputStream ds = ms.writer();
        ds.writeByte(indexcell);
        if (indexcell >= 0 && indexcell < this.session.user.landItems.size()) {
            // Lấy ô đất tại vị trí indexCell và cập nhật thông tin
            LandItem landItem = this.session.user.landItems.get(indexcell);
            farmItem itemf = PartManager.getInstance().findFarmitemByID(landItem.getType());
            landItem.setType(-1);
            int sanluong = (itemf.getQuantity()%100) * landItem.getSucKhoe()/100;
            ds.writeShort(sanluong);//so luong thu hoach duoc
        } else {
            // Nếu ô đất không tồn tại, có thể xử lý ngoại lệ hoặc thông báo lỗi
            System.out.println("Ô đất không tồn tại hoặc indexCell không hợp lệ.");
        }
        saveFarmState();
        //ds.writeShort(sanluong);//so luong thu hoach duoc
        ds.flush();
        this.session.sendMessage(ms);
    }
   // mở ô đất
    public void doRequestslot(Message ms) throws IOException {
        int id = ms.reader().readInt();//id user
        int nextSlot = this.session.user.landItems.size() + 1;
        int priceXu = nextSlot * 5000;
        int priceLuong = nextSlot * 5;
        ms = new Message(Cmd.REQUEST_SLOT);
        DataOutputStream ds = ms.writer();
        ds.writeUTF("Bạn có muốn mở ô đất " + nextSlot + " với giá " + priceXu + " xu hoặc " + priceLuong + " lượng không ?");
        ds.flush();
        this.session.sendMessage(ms);
    }

//mở ô đất
    public void openLand(Message ms) throws IOException {
    int id = ms.reader().readInt(); // ID của nông trại
    byte typeBuy = ms.reader().readByte(); // 1: xu, 2: lượng
    int nextSlot = this.session.user.landItems.size() + 1;
    int priceXu = nextSlot * 5000;
    int priceLuong = nextSlot * 5;

    if (typeBuy == 1) {
        if (this.session.user.getXu() < priceXu) {
            this.session.user.getAvatarService().serverDialog("Bạn không đủ " + priceXu + " xu để mở ô đất!");
            return;
        }
        this.session.user.updateXu(-priceXu);
    } else {
        if (this.session.user.getLuong() < priceLuong) {
            this.session.user.getAvatarService().serverDialog("Bạn không đủ " + priceLuong + " lượng để mở ô đất!");
            return;
        }
        this.session.user.updateLuong(-priceLuong);
    }

    this.session.user.landItems.add(new LandItem(0, -1, 100, 0, false, false, false, LocalDateTime.now())); // Ô đất mặc định
    saveFarmState();

    ms = new Message(Cmd.OPEN_LAND);
    DataOutputStream ds = ms.writer();
    ds.writeInt(id);
    ds.writeInt(1);
    ds.writeByte(typeBuy);     // Thông tin giao dịch hoặc mã người dùng
    ds.writeUTF("Đã mở ô đất thành công"); // Thông báo mở đất thành công

    // Ghi thêm thông tin mô tả cho ô đất vừa được mở
    ds.writeInt((int)this.session.user.getXu());
    ds.writeInt(this.session.user.getLuong());
    ds.writeInt(0);
    ds.flush();

    this.session.sendMessage(ms);
    }


    public void setBigFarm(Message ms) throws IOException {


        ms = new Message(51);
        DataOutputStream ds = ms.writer();
        int[] images = {99, 206};
        ds.writeByte(images.length);
        for (int i = 0; i < images.length; ++i) {
            ds.writeShort(i);
            ds.writeShort(images[i]);
        }
        ds.writeInt(15378);
        ds.writeInt(62724);
        ds.flush();
        this.session.sendMessage(ms);


        //apk goc
//        ms = new Message(51);
//        DataOutputStream ds = ms.writer();
//        short b19 = 2;
//        ds.writeByte(b19);
//        short[] array2 = {0, 1};
//        for (short value : array2) {
//            ds.writeShort(value);
//        }
//        short[] array3 = {66, 6};
//        for (short value : array3) {
//            ds.writeShort(value);
//        }
//        ds.writeInt(15378);
//        ds.writeInt(59669);
//        ds.flush();
//        this.session.sendMessage(ms);
    }

    public void Buy_item_farm(Message ms) throws IOException {
        short id = ms.reader().readShort();
        byte n = ms.reader().readByte();
        byte type = ms.reader().readByte();
        System.out.println("item farm id "+id+" sl "+n+" type sell"+type);

        farmItem itemf = PartManager.getInstance().findFarmitemByID(id);

        if(type == 1){
            if(this.session.user.getXu()<itemf.getSell()*n){
                this.session.user.getAvatarService().serverDialog("bạn không đủ xu");
                return;
            }
        } else{
            if(this.session.user.getLuong()<itemf.getSell()*n){
                this.session.user.getAvatarService().serverDialog("bạn không đủ lượng");
                return;
            }
        }

        HatGiong hdid = this.session.user.findhatgiong(id);
        if(hdid != null){
            if((hdid.getSoluong()+n) >99){
                this.session.user.getAvatarService().serverDialog("số lượng nhiều rồi");
                return;
            }
        }

        ms = new Message(62);
        DataOutputStream ds = ms.writer();
        ds.writeShort(id);
        ds.writeByte(n);
        ds.writeInt((int) this.session.user.getXu());//.newMoney
        this.session.user.updateXu(-itemf.getSell()*n);
        ds.writeByte(type);
        ds.writeInt((int) this.session.user.getXu());
        ds.writeInt(this.session.user.getLuong());//luong
        ds.writeInt(0);//luongK
        ds.flush();
        this.session.sendMessage(ms);

        this.session.user.hatgiong.add(new HatGiong(id,n));
        saveFarmState();
    }

    public void Buy_ANIMAL(Message ms) throws IOException {
        byte n = ms.reader().readByte();//loai
        byte type = ms.reader().readByte();//typemua

        ms = new Message(Cmd.BUY_ANIMAL);
        DataOutputStream ds = ms.writer();
        ds.writeByte(n);
        ds.writeInt(0);//newMoney2
        ds.writeByte(type);
        ds.writeInt((int) 0);
        ds.writeInt(0);//luong
        ds.writeInt(0);//luongK
        ds.flush();
        this.session.sendMessage(ms);

        Animal newAnimal = new Animal(n,2000, 100, 0, 20, true, false, true); // Các giá trị mặc định
        this.session.user.Animal.add(newAnimal);
    }

    public void getBigFarm(Message ms) throws IOException {
        short imageID = ms.reader().readShort();
        String folder = this.session.getResourcesPath() + "bigFarm/";
        byte[] dat = Avatar.getFile(folder + imageID + ".png");
        if (dat == null) {
            return;
        }
        ms = new Message(54);
        DataOutputStream ds = ms.writer();
        ds.writeShort(imageID);
        ds.writeShort(dat.length);
        ds.writeShort(dat.length);
        for (int i = 0; i < dat.length; ++i) {
            ds.writeByte(dat[i]);
        }
        ds.flush();
        this.session.sendMessage(ms);
    }

    public void getImageData() {
        try {
            List<ImageInfo> imageInfos = GameData.getInstance().getFarmImageDatas();
            Message ms = new Message(Cmd.GET_IMAGE_FARM);
            DataOutputStream ds = ms.writer();
            ds.writeShort(imageInfos.size());
            for (ImageInfo imageInfo : imageInfos) {
                ds.writeShort(imageInfo.getId());
                ds.writeShort(imageInfo.getBigImageID());
                ds.writeByte(imageInfo.getX());
                ds.writeByte(imageInfo.getY());
                ds.writeByte(imageInfo.getW());
                ds.writeByte(imageInfo.getH());
            }
            ds.flush();
            this.sendMessage(ms);

        } catch (IOException e) {
            logger.debug("getImageData: " + e.getMessage());
        }
    }

    public void getTreeInfo(Message ms) throws IOException {
        byte[] dat = Avatar.getFile("res/data/farm_info.dat");
        if (dat == null) {
            return;
        }
        ms = new Message(Cmd.GET_TREE_INFO);
        DataOutputStream ds = ms.writer();
        ds.write(dat);
        ds.flush();
        this.session.sendMessage(ms);
    }

    public void getInventory(Message ms) throws IOException {
        User us = session.user;
        if (us.NongSanDacBiet.isEmpty()) {
            us.NongSanDacBiet.add(new NongSanDacBiet(255, 20));//thit ca
            us.NongSanDacBiet.add(new NongSanDacBiet(215, 680));//khe
            us.NongSanDacBiet.add(new NongSanDacBiet(214, 4));//tinh dau huong duong
        }
        ms = new Message(60);
        DataOutputStream ds = ms.writer();
        ds.writeByte(this.session.user.hatgiong.size());
        for (HatGiong hatgiong : this.session.user.hatgiong) {
            ds.writeByte(hatgiong.getId());
            ds.writeShort(hatgiong.getSoluong());
        }

        ds.writeByte(this.session.user.NongSan.size());
        for (NongSan ns : this.session.user.NongSan) {
            ds.writeByte(ns.getId());
            ds.writeShort(ns.getSoluong());
        }

        ds.writeInt(Math.toIntExact(this.session.user.getXu()));
        ds.writeByte(us.getLeverFarm());
        ds.writeByte(us.getLeverPercen());

        ds.writeByte(this.session.user.PhanBon.size());
        for (PhanBon pb : this.session.user.PhanBon) {
            ds.writeShort(pb.getId());
            ds.writeShort(pb.getSoluong());
        }
        /// ///////
        ds.writeByte(us.NongSanDacBiet.size());
        for (NongSanDacBiet i : us.NongSanDacBiet) {
            ds.writeShort(i.getId());
            ds.writeShort(i.getSoluong());
        }
        ds.writeByte(1);
        ds.writeInt(64000);
        ds.writeBoolean(true);
        ds.writeShort(us.getLeverFarm());
        ds.writeByte(us.getLeverPercen());
        ds.writeByte(this.session.user.NongSan.size());
        for (NongSan ns : this.session.user.NongSan) {
            ds.writeShort(ns.getId());
            ds.writeInt(ns.getSoluong());
        }

        /// //////
        ds.writeByte(us.NongSanDacBiet.size());
        for (NongSanDacBiet i : us.NongSanDacBiet) {
            ds.writeShort(i.getId());
            ds.writeInt(i.getSoluong());
        }
        ds.flush();
        this.session.sendMessage(ms);
    }

    private void writeInfoCell(DataOutputStream ds, LandItem land) throws IOException {
        ds.writeShort((int)land.getMinutesSincePlanted());
        ds.writeByte(land.getSucKhoe());
        ds.writeByte(1); //100 la héo
        ds.writeBoolean(land.isWatered());
        ds.writeBoolean(land.isFertilized());
        ds.writeBoolean(land.isHarvestable());
    }

    private void writeInfoAnimal(DataOutputStream ds, Animal animal) throws IOException {
        ds.writeInt(animal.getHealth());
        ds.writeByte(animal.getLevel());
        ds.writeByte(animal.getResourceCount());
        ds.writeByte(animal.getNextProductionTime());
        ds.writeBoolean(animal.isAlive());
        ds.writeBoolean(animal.isReadyForBreeding());
        ds.writeBoolean(animal.isHarvestable());
    }


    public void joinFarm(Message ms) throws IOException, SQLException {
        int userId = ms.reader().readInt();
        ms = new Message(Cmd.JOIN);
        DataOutputStream ds = ms.writer();
        ds.writeInt(userId);


        int landSize = this.session.user.landItems.size();
        ds.writeByte(landSize);  // Ghi số lượng ô đất

        // Ghi thông tin các ô đất (cây)
        for (int i = 0; i < landSize; ++i) {
            LandItem landItem =  this.session.user.landItems.get(i);
            if (landItem.getType() >= 0) {
                ds.writeByte(landItem.getType());  //id
                writeInfoCell(ds, landItem);
            } else {
                ds.writeByte(-1);  // Không có cây trong ô đất này
            }
        }
        ds.writeByte(this.session.user.Animal.size());  // Ghi số lượng động vật
        for (Animal animal : this.session.user.Animal) {
            ds.writeByte(animal.getId());  // Ghi ID động vật (có thể là `animal.getType()` hoặc ID khác)
            writeInfoAnimal(ds, animal);  // Ghi thông tin về động vật vào DataOutputStream
        }

        long now = System.currentTimeMillis();
        short remStarMins = 0;
        if (this.session.user.starfruitEndTime > 0) {
            if (now >= this.session.user.starfruitEndTime) {
                this.session.user.starfruitLevel++;
                this.session.user.starfruitEndTime = 0L;
                saveFarmState();
            } else {
                remStarMins = (short) Math.max(1, (this.session.user.starfruitEndTime - now + 59_999L) / 60_000L);
            }
        }

        short remCookMins = 0;
        if (this.session.user.cookingId > 0) {
            long remCookMs = this.session.user.cookingEndTime - now;
            remCookMins = remCookMs > 0 ? (short) Math.max(1, (remCookMs + 59_999L) / 60_000L) : 0;
        }

        // Ghi thông tin khác
        ds.writeByte(10);// chỉnh kích cỡ chuồng bò
        ds.writeByte(10);//chỉnh kích cỡ hồ cá
        ds.writeShort(this.session.user.starfruitLevel);  //cấp độ cây khế
        ds.writeShort(43);//43//img cay khe
        ds.writeShort(46);//46//img qua khe
        ds.writeShort(180);  // Số khế có thể thu hoạch
        ds.writeShort(0);//
        ds.writeShort(0);//0
        ds.writeShort(remStarMins);//thời gian nâng cấp cây khế còn lại (phút)

        // Ghi trạng thái các ô đất
        for (int i = 0; i < landSize; ++i) {
            ds.writeByte(1);  // Trạng thái ô đất
        }

        ds.writeShort(this.session.user.cookingId);//nấu ăn
        ds.writeShort(remCookMins);
        ds.flush();

        this.session.sendMessage(ms);
    }


    public void getImgFarm(Message ms) throws IOException {
        short imageID = ms.reader().readShort();
        String folder = session.getResourcesPath() + "farm/";
        byte[] dat = Avatar.getFile(folder + imageID + ".png");
        if (dat == null) {
            return;
        }
        ms = new Message(Cmd.GET_IMG_FARM);
        DataOutputStream ds = ms.writer();
        ds.writeShort(imageID);
        ds.writeShort(dat.length);
        ds.write(dat);
        ds.flush();
        this.session.sendMessage(ms);
    }
}
