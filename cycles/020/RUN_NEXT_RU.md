# Три подготовленных испытания
Проверь https://www.minecraft.net/eula. Если принимаешь условия, самостоятельно создай файл eula.txt с единственной строкой eula=true в каждом из трёх изолированных каталогов:
D:\MinecraftEngineeringLab\cycles\020\wisp-mdg\run-gametest
D:\MinecraftEngineeringLab\cycles\020\fabric-runtime\positive
D:\MinecraftEngineeringLab\cycles\020\fabric-runtime\negative
Никакие другие профили не затрагиваются. Не запускай тесты одновременно. Следующий цикл должен начать с проверки файлов, памяти и точных хешей, затем последовательно run-wisp-qa.py --run, run-packtest.py positive --run, run-packtest.py negative --run через установленный Python. Проверить реальные имена, число и результат тестов, не только код выхода. При падении исправить точную причину, при отсутствии согласия не запускать. Три GameTest Wisp ещё не выполнялись, обычный клиент и PBR требуют отдельного теста. 
