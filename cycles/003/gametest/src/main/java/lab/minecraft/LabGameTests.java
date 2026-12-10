package lab.minecraft;
import net.minecraft.core.BlockPos;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.level.block.Blocks;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;
@GameTestHolder("mclab")
@PrefixGameTestTemplate(false)
public class LabGameTests {
    @GameTest(template="empty", timeoutTicks=40)
    public static void realBlockPlacement(GameTestHelper helper) {
        BlockPos p = new BlockPos(1,1,1);
        helper.setBlock(p, Blocks.OAK_LOG);
        helper.assertBlockPresent(Blocks.OAK_LOG, p);
        helper.succeed();
    }
    @GameTest(template="empty", timeoutTicks=40)
    public static void positiveOrControlledFailure(GameTestHelper helper) {
        BlockPos p = new BlockPos(1,1,1);
        helper.setBlock(p, Blocks.STONE);
        helper.assertBlockPresent(Boolean.getBoolean("mclab.intentionalFailure") ? Blocks.DIRT : Blocks.STONE, p);
        helper.succeed();
    }
}
